import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GatewayErrorDto {
  @ApiProperty({ type: 'integer' })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];

  @ApiPropertyOptional({ description: 'Tipo de error de la capa HTTP.' })
  error?: string;

  @ApiPropertyOptional({
    type: 'string',
    format: 'date-time',
    description: 'Fecha y hora de un error RPC.',
  })
  timestap?: string;
}
