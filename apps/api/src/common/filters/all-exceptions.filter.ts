import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { StructuredLoggerService } from '../logger/structured-logger.service';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: StructuredLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'InternalServerError';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resBody = exception.getResponse();
      if (typeof resBody === 'string') {
        message = resBody;
        error = exception.name;
      } else if (typeof resBody === 'object' && resBody !== null) {
        const bodyObj = resBody as Record<string, unknown>;
        message =
          (bodyObj.message as string | string[]) || exception.message || message;
        error = (bodyObj.error as string) || exception.name;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        error = 'Conflict';
        message = 'A record with the provided unique identifier already exists.';
      } else if (exception.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        error = 'NotFound';
        message = 'Requested record was not found.';
      } else {
        statusCode = HttpStatus.BAD_REQUEST;
        error = 'DatabaseRequestError';
        message = 'Unable to process the database request.';
      }
    }

    if (statusCode >= 500) {
      this.logger.error(
        {
          event: 'unhandled_exception',
          method: request.method,
          path: request.url,
          statusCode,
          errorMessage:
            exception instanceof Error ? exception.message : 'Unknown error',
        },
        exception instanceof Error ? exception.stack : undefined,
        'AllExceptionsFilter',
      );
    }

    response.status(statusCode).json({
      success: false,
      statusCode,
      error,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}

