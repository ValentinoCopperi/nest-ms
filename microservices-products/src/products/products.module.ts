import { Module } from '@nestjs/common';
import { S3Module } from '../s3/s3.module';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';

@Module({
  imports: [S3Module],
  controllers: [ProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
