import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: string[];
  };
  meta: {
    requestId: string;
    timestamp: string;
    path: string;
  };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const normalized = this.normalizeResponse(exceptionResponse, status);
    const requestId =
      typeof request.id === 'string' || typeof request.id === 'number'
        ? String(request.id)
        : (request.header('x-request-id') ?? 'unknown');

    if (status >= 500) {
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(`${request.method} ${request.originalUrl} failed`, stack);
    }

    const body: ErrorEnvelope = {
      error: normalized,
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
        path: request.originalUrl,
      },
    };

    response.status(status).json(body);
  }

  private normalizeResponse(
    value: string | object | undefined,
    status: number,
  ): ErrorEnvelope['error'] {
    if (typeof value === 'string') {
      return { code: this.codeFor(status), message: value };
    }

    if (value && 'message' in value) {
      const rawMessage = (value as { message?: unknown }).message;
      const rawCode = (value as { code?: unknown }).code;
      const messages = Array.isArray(rawMessage)
        ? rawMessage.filter((item): item is string => typeof item === 'string')
        : [];

      return {
        code: typeof rawCode === 'string' ? rawCode : this.codeFor(status),
        message:
          messages[0] ??
          (typeof rawMessage === 'string' ? rawMessage : (HttpStatus[status] ?? 'Request failed')),
        ...(messages.length > 1 ? { details: messages } : {}),
      };
    }

    return {
      code: this.codeFor(status),
      message:
        status === 500 ? 'An unexpected error occurred' : (HttpStatus[status] ?? 'Request failed'),
    };
  }

  private codeFor(status: number): string {
    return (HttpStatus[status] ?? 'REQUEST_ERROR')
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .replaceAll(' ', '_')
      .toUpperCase();
  }
}
