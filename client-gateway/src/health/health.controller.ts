import { Controller, Get, Header, HttpStatus, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import {
  DependenciesResponseDto,
  ReadinessResponseDto,
} from './health-response.dto';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('live')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Verificar que el Gateway responde' })
  @ApiOkResponse({
    description: 'El proceso HTTP del Gateway responde.',
    schema: {
      type: 'object',
      required: ['status'],
      properties: { status: { type: 'string', enum: ['ok'] } },
    },
  })
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Verificar la conexión del Gateway con NATS' })
  @ApiOkResponse({ type: ReadinessResponseDto })
  @ApiServiceUnavailableResponse({
    description: 'El Gateway no puede comunicarse con NATS.',
    type: ReadinessResponseDto,
  })
  async readiness(@Res({ passthrough: true }) response: Response) {
    const result = await this.health.readiness();
    if (result.status === 'error') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return result;
  }

  @Get('dependencies')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Consultar el diagnóstico de Orders, Products y Customers',
  })
  @ApiOkResponse({ type: DependenciesResponseDto })
  @ApiServiceUnavailableResponse({
    description: 'Al menos una comprobación de Orders o Products falló.',
    type: DependenciesResponseDto,
  })
  async dependencies(@Res({ passthrough: true }) response: Response) {
    const result = await this.health.dependencies();
    if (result.status === 'error') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return result;
  }
}
