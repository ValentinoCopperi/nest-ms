import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

type CheckStatus = 'up' | 'down';

class HealthStatusDto {
  @ApiProperty({ enum: ['ok', 'error'] })
  status: 'ok' | 'error';
}

export class ReadinessResponseDto extends HealthStatusDto {
  @ApiProperty({ enum: ['up', 'down'] })
  nats: CheckStatus;
}

export class ServiceHealthDto {
  @ApiProperty({ enum: ['up', 'down'] })
  status: CheckStatus;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'string', enum: ['up', 'down'] },
  })
  checks?: Record<string, CheckStatus>;
}

export class DependenciesResponseDto extends HealthStatusDto {
  @ApiProperty({ type: ServiceHealthDto })
  orders: ServiceHealthDto;

  @ApiProperty({ type: ServiceHealthDto })
  products: ServiceHealthDto;

  @ApiProperty({ type: ServiceHealthDto })
  customers: ServiceHealthDto;
}
