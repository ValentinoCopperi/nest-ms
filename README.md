# Productos y órdenes

El gateway expone HTTP bajo `/api` y se comunica con los microservicios por NATS.
Cada microservicio utiliza su propia base MySQL mediante Prisma.

| Operación | Endpoint |
| --- | --- |
| Crear producto | `POST /api/products` |
| Listar productos | `GET /api/products?page=1&limit=10` |
| Consultar producto por ID o slug | `GET /api/products/:id` |
| Validar productos | `POST /api/products/validate` |
| Actualizar producto | `PUT /api/products/:id` |
| Eliminar producto | `DELETE /api/products/:id` |
| Crear orden | `POST /api/orders` |
| Listar órdenes | `GET /api/orders?page=1&limit=10&status=PENDING` |
| Consultar orden | `GET /api/orders/:uuid` |
| Actualizar orden | `PUT /api/orders/:uuid` |
| Eliminar orden | `DELETE /api/orders/:uuid` |

Los listados de Products y Orders devuelven `{ "items": [], "page": 1,
"limit": 10, "hasMore": false }`. `page` acepta de 1 a 10.000 y `limit` de
1 a 100. `hasMore` indica si hay otra página con los mismos filtros.

| Listado | Filtros opcionales | Ordenamiento |
| --- | --- | --- |
| Products | `active`, `search` (nombre o slug), `minPrice`, `maxPrice` | `sortBy=id\|slug\|price\|createdAt`, `sortOrder=asc\|desc`. Por defecto, ID ascendente. |
| Orders | `status`, `customerId`, `paid`, `createdFrom`, `createdTo` | `sortBy=createdAt\|updatedAt\|totalAmount\|totalItems`, `sortOrder=asc\|desc`. Por defecto, creación descendente. |

Las fechas usan `YYYY-MM-DD` y ambos días del rango se incluyen en UTC.
`status` acepta `PENDING`, `DELIVERED`, `CANCELLED` o `PAID`. Cada orden
en `items` incluye sus ítems en `orderItem`.

```text
GET /api/products?page=2&limit=10&active=true&search=remera&minPrice=50&sortBy=price
GET /api/orders?status=PENDING&paid=false&createdFrom=2026-12-01&sortBy=totalAmount&sortOrder=asc
```

Para crear un producto:

```json
{ "slug": "remera-nike", "name": "Remera Nike", "description": "Remera de algodón.", "price": 150.25 }
```

Un slug duplicado devuelve `409`. Para validar productos, usa los IDs devueltos
por la creación o el listado:

```json
{ "ids": [1, 2, 1] }
```

La validación devuelve una sola entrada por producto y rechaza la solicitud con
`400` si alguno falta o está desactivado. También se utiliza internamente al crear órdenes.
Los productos se crean activos por defecto y se pueden filtrar con `?active=true`
o `?active=false`. Si se omite el nombre, la API usa el slug como nombre visible.
El precio acepta hasta dos decimales y el JSON conserva el tipo numérico. MySQL
guarda los importes como `DECIMAL(15, 2)` y Orders calcula los totales con aritmética decimal.

Para crear una orden:

```json
{
  "items": [
    { "productId": 1, "quantity": 2 },
    { "productId": 2, "quantity": 1 }
  ]
}
```

La orden usa los precios actuales del catálogo, calcula `totalAmount` y
`totalItems` y guarda la orden y sus ítems juntos. Cada ítem nuevo conserva el
nombre, el slug y el precio del producto. Los ítems anteriores tienen `null`
en los campos de nombre y slug. El campo `price` de cada ítem
es opcional para compatibilidad con solicitudes anteriores: si se envía, se
valida su formato, pero el precio guardado siempre se toma del catálogo.
Si falla la validación del catálogo, la orden no se crea.

Los `PUT` aceptan cambios parciales y devuelven el recurso actualizado con
`200`. Products acepta `slug`, `name`, `description`, `price` y `active`.
Envía `description: null` para limpiar la descripción. Para órdenes,
se puede enviar `status`, `items` o ambos. Enviar `items` reemplaza todos los
ítems y recalcula los totales con los precios actuales del catálogo. Cambiar
solo el estado conserva los ítems y totales. Un cuerpo vacío devuelve `400`
y un recurso inexistente devuelve `404`.

Pasar una orden pendiente a `PAID` fija `paid` y registra `paidAt`. Repetir la
solicitud conserva la fecha original. Modificar ítems, reabrir, cancelar o
borrar una orden pagada devuelve `409`.

Los `DELETE` devuelven `204` al completar la operación y `404` para un recurso
inexistente. Al eliminar una orden también se eliminan sus ítems. Al eliminar
un producto, los ítems de órdenes existentes conservan el ID y el precio
guardados.

## Listado, estadísticas y notas de clientes

| Operación | Endpoint |
| --- | --- |
| Listar clientes | `GET /api/customers?page=1&limit=10&active=true&search=ada` |
| Consultar totales por estado | `GET /api/customers/stats` |
| Consultar notas de un cliente | `GET /api/customers/:id/notes?page=1&limit=10` |
| Agregar una nota | `POST /api/customers/:id/notes` |

El listado busca por nombre o correo y admite `active=true` o `active=false`.
Los listados devuelven `items`, `page`, `limit` y `hasMore`, con hasta 100
resultados por página. Para agregar una nota, enviá
`{"body":"Prefiere recibir avisos por correo."}`. Las notas quedan asociadas
al cliente y se pueden consultar aunque el perfil esté inactivo.

Las bases nuevas aplican el SQL de Customers al inicializar su volumen. Para
un volumen existente, ejecutá la migración de notas antes de reconstruir el
servicio.

```bash
docker compose --env-file .env.dev exec -T customers-db \
  sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u "$MYSQL_USER" "$MYSQL_DATABASE"' \
  < customers-microservice/migrations/002_create_customer_notes.sql
docker compose --env-file .env.dev up -d --build customers-ms client-gateway
```

## Imágenes de productos en S3

`POST /api/products` acepta JSON y también un formulario con el campo opcional
`image`. Los formatos admitidos son JPEG, PNG y WebP de hasta 700 KiB.

```bash
curl -X POST http://localhost:3000/api/products \
  -F 'slug=remera-azul' \
  -F 'price=150.25' \
  -F 'image=@foto.jpg'
```

Products guarda el original en S3 y su referencia en MySQL. Tanto la creación
como `GET /api/products/:id` y el listado devuelven `images`. Cada imagen
incluye `url`, que vence a los cinco minutos. Una nueva consulta genera otra
URL. Para un producto sin fotos, `images` es un arreglo vacío.

Configurá `AWS_REGION` y `PRODUCT_IMAGES_ORIGINALS_BUCKET` en el entorno de
Products. Si usás Docker Compose con un perfil local, definí `AWS_PROFILE` en
`.env.dev` y usá el archivo adicional que monta la configuración de AWS en
modo de solo lectura.

```bash
docker compose --env-file .env.dev -f docker-compose.yml -f docker-compose.aws.yml up -d --build
docker compose --env-file .env.dev -f docker-compose.yml -f docker-compose.aws.yml exec products-ms npm run prisma:migrate:deploy
```

El paso de Prisma agrega la tabla `ProductImage`. Para bases de desarrollo
administradas con `db push`, seguí el procedimiento de la sección Desarrollo.

### Miniaturas con Lambda

Desde la raíz del repo, generá el ZIP para Node.js 22 ARM64 y revisá el plan.
El paquete local se guarda en `lambdas/product-thumbnail/build/thumbnail.zip`.
Volvé a empaquetarlo cuando cambies el handler o sus dependencias.

```bash
./lambdas/product-thumbnail/package.sh
terraform -chdir=terraform plan -out=thumbnails.tfplan
```

Una vez aplicado el plan, creá un producto con una foto. S3 invoca la función
al crear el original bajo `productos/`. La Lambda guarda
`productos/<imageId>/thumb-320.webp` en el bucket que devuelve
`terraform -chdir=terraform output -raw thumbnails_bucket_name`. Buscá ese
`imageId` en CloudWatch en el grupo `/aws/lambda/nest-ms-product-thumbnail`.

Configurá ese bucket en `PRODUCT_IMAGES_THUMBNAILS_BUCKET` en Products. El
listado y el detalle agregan `thumbnailUrl` cuando la miniatura ya existe.
La URL firmada del original sigue disponible en `url`. Ambas URLs vencen a
los cinco minutos.

## Tiempos de espera y reintentos

Las consultas y la validación del catálogo tienen hasta 2 segundos por intento.
Si vence el plazo o NATS pierde la conexión o se queda sin un consumidor, se
hace un solo reintento después de 200 ms. Esto también aplica a la validación
que Orders hace antes de guardar una orden. Los errores de negocio, como un
producto inexistente, se devuelven en el primer intento.

Las escrituras se envían una vez. El gateway espera hasta 5 segundos para
escrituras de productos, 15 segundos para crear un producto con imagen o para
crear o actualizar órdenes y 8
segundos para eliminarlas. Un plazo agotado devuelve `504`. Si NATS o el
servicio requerido no está disponible, el gateway devuelve `503`. Si se agota
el plazo de una escritura, su resultado puede haber quedado guardado en el servicio.

## Swagger del gateway

Con el gateway levantado, abre [Swagger UI](http://localhost:3000/api/docs).
Desde «Try it out» podés ejecutar las operaciones de Products, Orders y Health.
El contrato OpenAPI también está disponible en
[JSON](http://localhost:3000/api/docs-json) y
[YAML](http://localhost:3000/api/docs-yaml). Si cambias `CLIENT_GATEWAY_PORT`,
usa ese puerto en los enlaces.

## Seguir una creación de orden por su Request ID

En `POST /api/orders`, el Gateway genera un UUID y lo devuelve en el encabezado
`X-Request-Id`. Envía el mismo ID a Orders en los encabezados de NATS, y Orders
lo reenvía a Products cuando valida el catálogo. Los tres registran el ID y la
duración de su operación en logs JSON. El Gateway también registra el código HTTP.

Usá el ID de un producto activo en el cuerpo. Copiá el `X-Request-Id` de la
respuesta y buscá ese valor en los logs.

```bash
curl -i http://localhost:3000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"items":[{"productId":1,"quantity":1}]}'

docker compose --env-file .env.dev logs client-gateway orders-ms products-ms \
  | rg -F '<X-Request-Id de la respuesta>'
```

Al repetir con un `productId` inexistente, Products registra el fallo de
validación, Orders indica que falló al calcular los ítems y el Gateway devuelve
`400` con el mismo ID que figura en esos logs.

## Desarrollo

Si estás en un checkout nuevo, copiá la plantilla y configurá tus valores locales.

```bash
cp .env.dev.example .env.dev
```

Con Docker Desktop iniciado, levantá los servicios y aplicá las migraciones.

```bash
docker compose --env-file .env.dev up -d --build
docker compose --env-file .env.dev exec products-ms npm run prisma:migrate:deploy
docker compose --env-file .env.dev exec orders-ms npm run prisma:migrate:deploy
```

Para levantar solo el MySQL de Orders con su Compose independiente, ejecutá
este comando desde la raíz.

```bash
docker compose --env-file .env.dev -f orders-microservices/docker-compose.yml up -d
```

Si tus bases locales ya se administran con `db push`, sincronízalas desde los
contenedores reconstruidos con `npx prisma db push` en `products-ms` y
`orders-ms`. Ese comando no registra las migraciones en el historial de Prisma.

La red `app-microservices-nest` y los volúmenes `products-ms-db` y `orders-ms-db`
son externos en el Compose existente y deben existir antes de levantarlo.
El gateway utiliza el puerto `CLIENT_GATEWAY_PORT` del archivo de entorno.

Los tres servicios montan `src` y usan polling de TypeScript para detectar cambios
desde Windows. Los cambios de código recargan la aplicación automáticamente;
los cambios del esquema Prisma, dependencias o Dockerfile requieren reconstruir la imagen.

El historial de órdenes incluye `20261129040000_add_order_items`. Si una base
existente ya recibió ese cambio fuera del historial, comprueba primero que el
esquema coincida con `prisma/schema.prisma` y registra esa migración como aplicada
con `prisma migrate resolve --applied 20261129040000_add_order_items`, en lugar
de volver a crear `OrderItem`. No se requiere borrar ni reiniciar los datos.

Para ejecutar las pruebas de regresión, desde cada microservicio:

```bash
npm run build
npm test -- --runInBand
```

## Sondas HTTP del Gateway

| Sonda | Qué comprueba |
| --- | --- |
| `GET /api/health/live` | Devuelve `200` si el Gateway responde por HTTP. |
| `GET /api/health/ready` | Devuelve `200` si el Gateway puede comunicarse con NATS y `503` si falla la conexión. |
| `GET /api/health/dependencies` | Consulta las sondas internas de Orders y Products en paralelo. Devuelve `200` si todos los chequeos pasan y `503` con el estado de ambos servicios si alguno falla. |

Las tres rutas están en la sección **Health** de Swagger. La disponibilidad del
Gateway depende de NATS. Si Products falla, el diagnóstico lo indica y se pueden
seguir leyendo órdenes mientras Orders y NATS estén disponibles.

```bash
curl -i http://localhost:3000/api/health/dependencies
```

Compose configura `ORDERS_HEALTH_URL` y `PRODUCTS_HEALTH_URL` con las direcciones
internas de los servicios. Fuera de Compose, los valores por defecto usan
`127.0.0.1` con los puertos `3002` para Orders y `3001` para Products.

## Sondas internas de Orders y Products

| Sonda | Qué comprueba |
| --- | --- |
| `GET /health/live` | Devuelve `200` mientras el proceso HTTP pueda responder. |
| `GET /health/ready` | Devuelve `200` si el servicio puede comunicarse con NATS y su MySQL. Devuelve `503` si falla alguno. |
| `GET /health/dependencies` | Muestra qué dependencia está `up` o `down`. En Orders también verifica que Products pueda responder por NATS y consultar su base. Si falla una comprobación, devuelve `503`. |

Docker Compose usa `/health/ready`. Una caída de Products aparece en el
diagnóstico de Orders, que sigue listo para leer las órdenes ya guardadas
mientras su MySQL y NATS estén disponibles.

Los puertos HTTP internos son `3001` en Products y `3002` en Orders. Podés
consultar las sondas desde los contenedores:

```bash
docker compose --env-file .env.dev exec -T products-ms node -e 'fetch("http://127.0.0.1:3001/health/ready").then(async r => console.log(r.status, await r.json()))'
docker compose --env-file .env.dev exec -T orders-ms node -e 'fetch("http://127.0.0.1:3002/health/dependencies").then(async r => console.log(r.status, await r.json()))'
```
