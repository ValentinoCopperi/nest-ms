import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class ProductFormInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context
      .switchToHttp()
      .getRequest<Request<object, unknown, Record<string, unknown>>>();
    if (request.is('multipart/form-data') && request.body) {
      const { price, active } = request.body;
      if (typeof price === 'string' && price.trim()) {
        request.body.price = Number(price);
      }
      if (active === 'true' || active === 'false') {
        request.body.active = active === 'true';
      }
    }
    return next.handle();
  }
}
