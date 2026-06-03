import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse = isHttp ? exception.getResponse() : null;
    const exceptionName =
      exception instanceof Error ? exception.name || 'Error' : 'Error';

    let errorMessage: string | string[] = 'Internal server error';
    let validationErrors: any[] = [];

    if (isHttp && exceptionResponse && typeof exceptionResponse === 'object') {
      const response = exceptionResponse as any;
      
      // Extract message
      if (response.message) {
        errorMessage = response.message;
      }
      
      // Extract validation errors if present (class-validator format)
      if (Array.isArray(response.message)) {
        validationErrors = response.message.map((msg: any) => {
          if (typeof msg === 'string') return msg;
          if (msg.constraints) {
            return `${msg.property}: ${Object.values(msg.constraints).join(', ')}`;
          }
          return String(msg);
        });
        errorMessage = validationErrors;
      }
      
      // Handle error field
      const responseError = response.error || '';
    } else if (exception instanceof Error) {
      errorMessage = exception.message;
    }

    const errorBody = {
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message: Array.isArray(errorMessage)
        ? errorMessage.length === 1
          ? [errorMessage[0]]
          : errorMessage
        : [errorMessage],
      error: isHttp ? exceptionName : exceptionName,
      ...(validationErrors.length > 0 && { validationErrors }),
    };

    this.logger.error(
      `${request.method} ${request.url} ${status} - ${JSON.stringify(errorMessage)}`,
    );

    response.status(status).json(errorBody);
  }
}
