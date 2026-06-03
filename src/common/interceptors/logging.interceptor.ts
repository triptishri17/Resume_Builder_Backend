import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body, user } = request;
    const startTime = Date.now();

    const userId = user?.id || 'anonymous';

    // Log request body for POST requests (helps with debugging validation issues)
    if (method === 'POST' && body && url.includes('/billing/create-checkout-session')) {
      this.logger.debug(
        `[${method}] ${url} - Payload: ${JSON.stringify(body)} - User: ${userId}`,
      );
    }

    this.logger.log(`[${method}] ${url} - User: ${userId}`);

    return next.handle().pipe(
      tap({
        next: () => {
          const response = context.switchToHttp().getResponse();
          const { statusCode } = response;
          const duration = Date.now() - startTime;
          this.logger.log(
            `[${method}] ${url} - ${statusCode} - ${duration}ms - User: ${userId}`,
          );
        },
        error: (error) => {
          const duration = Date.now() - startTime;
          this.logger.error(
            `[${method}] ${url} - Error: ${error.message} - ${duration}ms - User: ${userId}`,
          );
        },
      }),
    );
  }
}
