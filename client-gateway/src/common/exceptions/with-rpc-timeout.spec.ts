import { RpcException } from '@nestjs/microservices';
import { defer, firstValueFrom, NEVER, throwError } from 'rxjs';
import { withRpcTimeout } from './with-rpc-timeout';

describe('RPC deadlines', () => {
  it('limits a slow read to two attempts with a delay before the retry', async () => {
    jest.useFakeTimers();
    try {
      const attempt = jest.fn(() => NEVER);
      const result = firstValueFrom(
        defer(attempt).pipe(withRpcTimeout('Orders', { retryRead: true })),
      ).catch((error: unknown) => error);

      await jest.advanceTimersByTimeAsync(2199);
      expect(attempt).toHaveBeenCalledTimes(1);

      await jest.advanceTimersByTimeAsync(1);
      expect(attempt).toHaveBeenCalledTimes(2);

      await jest.advanceTimersByTimeAsync(2000);
      const error = await result;
      expect(error).toBeInstanceOf(RpcException);
      expect((error as RpcException).getError()).toMatchObject({
        statusCode: 504,
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('passes through a business error on the first read attempt', async () => {
    const failure = { statusCode: 404, message: 'Order not found' };
    const attempt = jest.fn(() => throwError(() => failure));

    const result = await firstValueFrom(
      defer(attempt).pipe(withRpcTimeout('Orders', { retryRead: true })),
    ).catch((error: unknown) => error);

    expect(result).toBeInstanceOf(RpcException);
    expect((result as RpcException).getError()).toEqual(failure);
    expect(attempt).toHaveBeenCalledTimes(1);
  });
});
