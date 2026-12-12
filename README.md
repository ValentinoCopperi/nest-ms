# Productos y órdenes

El gateway expone HTTP bajo `/api` y se comunica con los microservicios por NATS.
Cada microservicio utiliza su propia base MySQL mediante Prisma.

| Operación | Endpoint |
| --- | --- |
| Crear producto | `POST /api/products` |
| Listar productos | `GET /api/products?page=1&limit=10` |
| Consultar producto por ID o slug | `GET /api/products/:q` |
| Validar productos | `POST /api/products/validate` |
| Crear orden | `POST /api/orders` |
| Listar órdenes | `GET /api/orders?page=1&limit=10&status=PENDING` |
| Consultar orden | `GET /api/orders/:uuid` |

Los listados devuelven arreglos. `page` y `limit` deben ser enteros positivos.
El filtro `status` es opcional y acepta `PENDING`, `DELIVERED` o `CANCELLED`.
Las órdenes incluyen sus ítems en `orderItem`.

Para crear un producto:

```json
{ "slug": "remera-nike", "price": 150 }
```

Un slug duplicado devuelve `409`. Para validar productos, usa los IDs devueltos
por la creación o el listado:

```json
{ "ids": [1, 2, 1] }
```

La validación devuelve una sola entrada por producto y rechaza la solicitud con
`400` si falta alguno. También se utiliza internamente al crear órdenes.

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
`totalItems` y guarda la orden y sus ítems juntos. El campo `price` de cada ítem
es opcional para compatibilidad con solicitudes anteriores: si se envía, se
valida su formato, pero el precio guardado siempre se toma del catálogo.
Si un producto no existe, no se crea la orden. Si productos no responde dentro
de cinco segundos, órdenes devuelve `504`.

## Desarrollo

Con Docker Desktop iniciado y `.env.dev` configurado:

```bash
docker compose --env-file .env.dev up -d --build
docker compose --env-file .env.dev exec products-ms npm run prisma:migrate:deploy
docker compose --env-file .env.dev exec orders-ms npm run prisma:migrate:deploy
```

La red `app-microservices-nest` y los volúmenes `products-ms-db` y `orders-ms-db`
son externos en el Compose existente y deben existir antes de levantarlo.
El gateway utiliza el puerto `CLIENT_GATEWAY_PORT` del archivo de entorno.

Los tres servicios montan `src` y usan polling de TypeScript para detectar cambios
desde Windows. Los cambios de código recargan la aplicación automáticamente;
los cambios de dependencias o Dockerfile requieren reconstruir la imagen.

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
