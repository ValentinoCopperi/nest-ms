import { EmptyResponseException } from '@nestjs/microservices/errors/empty-response.exception';
import { ErrorCode, NatsError } from 'nats';
import { EmptyError } from 'rxjs';

const unavailableCodes = new Set<string>([
  ErrorCode.NoResponders,
  ErrorCode.ConnectionClosed,
  ErrorCode.ConnectionDraining,
  ErrorCode.ConnectionRefused,
  ErrorCode.ConnectionTimeout,
  ErrorCode.Disconnect,
]);

export function isNatsUnavailable(error: unknown) {
  return (
    error instanceof EmptyResponseException ||
    error instanceof EmptyError ||
    (error instanceof NatsError && unavailableCodes.has(error.code)) ||
    error === 'Error: Connection lost. Trying to reconnect...'
  );
}
