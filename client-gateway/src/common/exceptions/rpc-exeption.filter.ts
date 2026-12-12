import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { Response } from 'express';

@Catch(RpcException)
export class RpcCustomExeptionFilter implements ExceptionFilter {
  catch(exception: RpcException, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const error = exception.getError();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Unexpected error';

    if (typeof error === 'object' && error !== null) {
      if ('statusCode' in error) {
        const code = Number(error.statusCode);
        if (Number.isInteger(code) && code >= 400 && code <= 599) {
          status = code;
        }
      }
      if ('message' in error) {
        if (typeof error.message === 'string') {
          message = error.message;
        } else if (
          Array.isArray(error.message) &&
          error.message.every((value) => typeof value === 'string')
        ) {
          message = error.message as string[];
        }
      }
    }

    return response.status(status).json({
      statusCode: status,
      message,
      timestap: new Date(),
    });
  }
}
