# AGENTS.md

## Mapa del proyecto

- `client-gateway/` expone la API HTTP en NestJS y se comunica con los microservicios por NATS.
- `microservices-products/` gestiona el catálogo y las imágenes en S3.
- `orders-microservices/` gestiona órdenes y consulta a Products y Customers por NATS.
- `customers-microservice/` gestiona perfiles de clientes y usa Go con Gin.
- Products, Orders y Customers tienen cada uno su propia base MySQL.
- `lambdas/product-thumbnail/` genera miniaturas. `terraform/` define los recursos de AWS.

## Decisiones del Tech Lead

- Si pido análisis o diseño, trabajá en modo lectura.
- Consultame antes de ampliar el alcance, cambiar un contrato HTTP o NATS, o agregar una dependencia de producción, salvo que ya lo haya pedido.
- Yo ejecuto `terraform apply`.
- Este es un proyecto de estudio. Para cada cambio o decisión, explicá en lenguaje simple qué problema resuelve, por qué elegiste ese enfoque y cómo funciona dentro del proyecto. Usá un ejemplo concreto cuando ayude.
- Cuando pida una guía, avanzá paso a paso y explicá para qué sirve cada paso.

## Delegación

- Cuando pida delegar, asigná a cada agente una tarea concreta e indicá qué carpetas puede revisar o editar y qué resultado tiene que devolver.
- Si dos tareas dependen de un cambio en el mismo contrato HTTP o NATS, acordá conmigo ese cambio antes de delegar la implementación.
- Traeme un resumen con los hallazgos y las decisiones pendientes.

## Verificación

- NestJS: ejecutá `npm test` desde el servicio afectado.
- Customers: ejecutá `go test ./...` desde `customers-microservice/`.
- Terraform: comprobá el formato con `terraform -chdir=terraform fmt -check`.
- Al cerrar, indicá qué verificaste y qué quedó pendiente.
