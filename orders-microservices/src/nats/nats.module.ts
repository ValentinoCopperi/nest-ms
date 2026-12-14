import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { envs } from '../config/envs';
import { NATS_SERVERS } from '../config/services';

@Module({
  imports: [
    ClientsModule.register([
      {
        name: NATS_SERVERS,
        transport: Transport.NATS,
        options: {
          servers: envs.natsServers,
          maxReconnectAttempts: -1,
        },
      },
    ]),
  ],
  exports: [ClientsModule],
})
export class NatsModule {}
