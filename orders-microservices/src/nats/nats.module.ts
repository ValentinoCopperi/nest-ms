import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { NATS_SERVERS } from 'src/config/services';
import { envs } from 'src/config/envs';

@Module({


    imports: [
        ClientsModule.register([

            {
                name: NATS_SERVERS,
                transport: Transport.NATS,
                options: {
                    servers: envs.natsServers
                }
            }
        ])
    ],
    exports: [

        ClientsModule.register([
            {
                name: NATS_SERVERS,
                transport: Transport.NATS,
                options: {
                    servers: envs.natsServers
                }
            }
        ])
        
    ]


})
export class NatsModule { }
