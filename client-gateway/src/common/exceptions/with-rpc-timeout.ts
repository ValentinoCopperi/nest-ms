import { HttpStatus } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { EmptyResponseException } from '@nestjs/microservices/errors/empty-response.exception';
import { ErrorCode, NatsError } from 'nats';
import {
  catchError,
  EmptyError,
  Observable,
  retry,
  take,
  throwError,
  throwIfEmpty,
  timeout,
  TimeoutError,
  timer,
} from 'rxjs';

const unavailableCodes = new Set<string>([
  ErrorCode.NoResponders,
  ErrorCode.ConnectionClosed,
  ErrorCode.ConnectionDraining,
  ErrorCode.ConnectionRefused,
  ErrorCode.ConnectionTimeout,
  ErrorCode.Disconnect,
]);

function isNatsUnavailable(error: unknown) {
  return (
    error instanceof EmptyResponseException ||
    error instanceof EmptyError ||
    (error instanceof NatsError && unavailableCodes.has(error.code)) ||
    error === 'Error: Connection lost. Trying to reconnect...'
  );
}

export function withRpcTimeout(
  service: string,
  {
    retryRead = false,
    timeoutMs = retryRead ? 2000 : 5000,
  }: {
    retryRead?: boolean;
    timeoutMs?: number;
  } = {},
) {
  return <T>(source: Observable<T>) =>
    source.pipe(
      timeout({ first: timeoutMs }),
      take(1),
      throwIfEmpty(),
      retry({
        count: retryRead ? 1 : 0,
        delay: (error: unknown) =>
          error instanceof TimeoutError || isNatsUnavailable(error)
            ? timer(200)
            : throwError(() => error),
      }),
      catchError((error: unknown) => {
        if (error instanceof TimeoutError) {
          throw new RpcException({
            statusCode: HttpStatus.GATEWAY_TIMEOUT,
            message: `${service} microservice is not responding`,
          });
        }
        if (isNatsUnavailable(error)) {
          throw new RpcException({
            statusCode: HttpStatus.SERVICE_UNAVAILABLE,
            message: `${service} microservice is unavailable`,
          });
        }
        if (error instanceof RpcException) throw error;

        const failure =
          typeof error === 'object' && error !== null
            ? error
            : 'Unexpected error';
        throw new RpcException(failure);
      }),
    );
}
