import { Module } from '@nestjs/common';
import { NatsModule } from '../nats/nats.module';
import { CustomersController } from './customers.controller';

@Module({
  imports: [NatsModule],
  controllers: [CustomersController],
})
export class CustomersModule {}
