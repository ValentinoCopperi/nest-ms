## Prisma y productos

Este microservicio usa Prisma 7.3.0, MySQL y `@prisma/adapter-mariadb`,
siguiendo la estructura de `orders-microservices`. Requiere Node.js 22.12 o superior.

El modelo `Product` tiene `id` entero autoincremental, `slug` único (hasta 100
caracteres), `price`, `createdAt` y `updatedAt`. Se define en
`prisma/schema.prisma`. El cliente se genera en `src/generated/prisma` con
CommonJS para mantener la compilación y el arranque `node dist/main` de NestJS.
`PrismaService` se exporta globalmente desde `PrismaModule`.

Para trabajar localmente, copia `.env.example` a `.env` si todavía no tienes uno
y configura `DATABASE_URL` con una instancia MySQL accesible. Compose publica
la base de productos en `localhost:3308`; dentro de Docker se usa `products-db:3306`.

```bash
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run build
```

Para crear nuevas migraciones en desarrollo:

```bash
npm run prisma:migrate -- --name nombre_del_cambio
```

`migrate dev` necesita permisos para crear una base temporal o una
`SHADOW_DATABASE_URL` que apunte a una base separada. Para aplicar las migraciones
ya incluidas, utiliza `prisma:migrate:deploy`.

Desde la raíz del proyecto, con Docker Compose:

```bash
docker compose --env-file .env.dev up -d --build products-ms
docker compose --env-file .env.dev exec products-ms npm run prisma:migrate:deploy
```

Compose proporciona `DATABASE_URL` con las credenciales de su archivo de entorno.
`start:dev` y `build` generan el cliente automáticamente.

Compose monta `src` y ejecuta Nest en modo `--watch`. Para detectar los cambios
desde Windows, `products-ms` configura `TSC_WATCHFILE=DynamicPriorityPolling` y
`TSC_WATCHDIRECTORY=RecursiveDirectoryUsingDynamicPriorityPolling`. Los cambios
en archivos TypeScript recompilan y reinician la aplicación dentro del mismo
contenedor. Si cambias estas variables de Compose, aplica la configuración con
`docker compose --env-file .env.dev up -d --no-deps products-ms` desde la raíz.

El gateway expone `POST /api/products` y envía el mensaje `createProduct` por NATS.
El microservicio guarda el producto con Prisma y devuelve el registro creado,
incluyendo su ID y fechas. Un slug duplicado devuelve `409 Conflict`.

```http
POST http://localhost:3000/api/products
Content-Type: application/json

{
  "slug": "teclado-mecanico",
  "price": 150
}
```

`GET /api/products?page=1&limit=10` consulta MySQL con paginación, y
`GET /api/products/:q` permite buscar por ID o slug. `POST /api/products/validate`
recibe `{ "ids": [1, 2] }` y devuelve los productos del catálogo si existen todos.
Los IDs repetidos se validan una sola vez; los inexistentes generan un error `400`.
La creación de órdenes usa esta misma validación por NATS.

---

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
