import { INestApplication, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';
export type OrderCreationResponse = Response<unknown, { requestId: string }>;

export function setupCreateOrderRequestId(app: INestApplication) {
  const logger = new Logger('CreateOrderRequest');

  // Register before Nest installs its body parser so malformed JSON gets an ID too.
  app
    .getHttpAdapter()
    .post(
      '/api/orders',
      (
        _request: Request,
        response: OrderCreationResponse,
        next: NextFunction,
      ) => {
        const requestId = randomUUID();
        const startedAt = performance.now();
        response.locals.requestId = requestId;
        response.setHeader(REQUEST_ID_HEADER, requestId);

        response.once('close', () => {
          const statusCode = response.writableFinished
            ? response.statusCode
            : undefined;
          logger.log({
            service: 'client-gateway',
            operation: 'createOrder',
            requestId,
            statusCode,
            outcome:
              statusCode === undefined
                ? 'aborted'
                : statusCode >= 400
                  ? 'error'
                  : 'success',
            durationMs: Math.round(performance.now() - startedAt),
          });
        });

        next();
      },
    );
}
