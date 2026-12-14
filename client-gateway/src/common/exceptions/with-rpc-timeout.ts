import { HttpStatus } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { catchError, Observable, timeout, TimeoutError } from 'rxjs';

export function withRpcTimeout(service: string, milliseconds = 5000) {
  return <T>(source: Observable<T>) =>
    source.pipe(
      timeout(milliseconds),
      catchError((error: unknown) => {
        if (error instanceof TimeoutError) {
          throw new RpcException({
            statusCode: HttpStatus.GATEWAY_TIMEOUT,
            message: `${service} microservice is not responding`,
          });
        }
        const failure =
          typeof error === 'object' && error !== null
            ? error
            : 'Unexpected error';
        throw new RpcException(failure);
      }),
    );
}
