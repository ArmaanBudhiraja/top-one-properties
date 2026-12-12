import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { timingSafeEqualStrings } from '../../../common/utils/crypto.util';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from './jwt-auth.guard';

const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Enforces double-submit CSRF token and Origin verification for cookie-based
 * state-changing browser requests. Mobile Bearer requests without auth cookies
 * are exempt because browsers do not automatically attach Authorization headers.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_HTTP_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const hasAuthCookie = Boolean(
      request.cookies?.[ACCESS_COOKIE_NAME] ||
        request.cookies?.[REFRESH_COOKIE_NAME],
    );
    const hasBearerHeader = Boolean(
      request.headers.authorization?.startsWith('Bearer '),
    );

    if (hasBearerHeader && !hasAuthCookie) {
      return true;
    }

    const allowedOrigins = (
      this.config.get<string>('WEB_ORIGINS') || 'http://localhost:3000'
    )
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);

    const originHeader = request.headers.origin;
    if (originHeader && !allowedOrigins.includes(originHeader)) {
      throw new ForbiddenException('Origin not allowed.');
    }

    const csrfCookie = request.cookies?.[CSRF_COOKIE_NAME] as
      | string
      | undefined;
    const csrfHeader = request.headers['x-csrf-token'];
    const headerValue = Array.isArray(csrfHeader) ? csrfHeader[0] : csrfHeader;

    if (
      !csrfCookie ||
      !headerValue ||
      !timingSafeEqualStrings(csrfCookie, headerValue)
    ) {
      throw new ForbiddenException('Invalid or missing CSRF token.');
    }

    return true;
  }
}

