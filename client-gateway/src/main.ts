import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { envs } from './config/envs';
import { ConsoleLogger, Logger, ValidationPipe } from '@nestjs/common';
import { RpcCustomExeptionFilter } from './common/exceptions/rpc-exeption.filter';
import { HttpCustomExceptionFilter } from './common/exceptions/http-exception.filter';
import { setupSwagger } from './swagger';
import { setupCreateOrderRequestId } from './orders/create-order-request-id';

async function bootstrap() {
  const logger = new Logger('Main-Gateway');

  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({ json: true }),
  });

  app.setGlobalPrefix('api');
  setupCreateOrderRequestId(app);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(
    new RpcCustomExeptionFilter(),
    new HttpCustomExceptionFilter(),
  );

  setupSwagger(app);
  await app.listen(envs.port);

  logger.log(`Gateway is running on port ${envs.port}`);
}
bootstrap();
