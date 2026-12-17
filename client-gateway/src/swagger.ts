import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Nest MS Gateway')
    .setDescription('API HTTP para gestionar productos y órdenes.')
    .setVersion('0.0.1')
    .addTag('Products', 'Catálogo de productos')
    .addTag('Orders', 'Órdenes e ítems')
    .addTag('Customers', 'Perfiles y estado de clientes')
    .addTag('Health', 'Estado del Gateway y diagnóstico de los microservicios')
    .build();

  SwaggerModule.setup(
    'docs',
    app,
    () => {
      const document = SwaggerModule.createDocument(app, config);
      const body = document.paths['/api/products']?.post?.requestBody;
      if (body && 'content' in body) {
        const form = body.content['multipart/form-data'];
        if (form?.schema) {
          form.schema = {
            allOf: [
              form.schema,
              {
                type: 'object',
                properties: { image: { type: 'string', format: 'binary' } },
              },
            ],
          };
        }
      }
      return document;
    },
    { useGlobalPrefix: true },
  );
}
