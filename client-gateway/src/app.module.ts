import { Module } from '@nestjs/common';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { NatsModule } from './nats/nats.module';
import { CustomersModule } from './customers/customers.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ProductsModule,
    OrdersModule,
    NatsModule,
    HealthModule,
    CustomersModule,
  ],
})
export class AppModule {}
