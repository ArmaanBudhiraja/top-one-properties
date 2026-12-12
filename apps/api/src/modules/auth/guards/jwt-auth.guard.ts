import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AccountStatus, UserRole } from '@prisma/client';
import { Request } from 'express';
import { PrismaService } from '../../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AuthenticatedUser } from '../decorators/current-user.decorator';

export const ACCESS_COOKIE_NAME = 'topone_access';
export const REFRESH_COOKIE_NAME = 'topone_refresh';
export const CSRF_COOKIE_NAME = 'topone_csrf';

interface AccessTokenPayload {
  sub: string;
  sid: string;
  role: UserRole;
  typ: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<
      Request & { user?: AuthenticatedUser; authTransport?: 'cookie' | 'bearer' }
    >();

    const tokenInfo = this.extractToken(request);
    if (!tokenInfo) {
      throw new UnauthorizedException('Authentication required.');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessTokenPayload>(
        tokenInfo.token,
        {
          secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired session token.');
    }

    if (payload.typ !== 'access' || !payload.sub || !payload.sid) {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: {
            id: true,
            role: true,
            status: true,
            email: true,
            phone: true,
            name: true,
            deletedAt: true,
          },
        },
      },
    });

    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      !session.user ||
      session.user.deletedAt !== null ||
      session.user.status !== AccountStatus.ACTIVE
    ) {
      throw new UnauthorizedException('Session is no longer valid.');
    }

    request.authTransport = tokenInfo.transport;
    request.user = {
      userId: session.user.id,
      sessionId: session.id,
      role: session.user.role,
      email: session.user.email,
      phone: session.user.phone,
      name: session.user.name,
    };

    return true;
  }

  private extractToken(
    request: Request,
  ): { token: string; transport: 'cookie' | 'bearer' } | null {
    const cookieToken = request.cookies?.[ACCESS_COOKIE_NAME] as
      | string
      | undefined;
    if (cookieToken) {
      return { token: cookieToken, transport: 'cookie' };
    }

    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const bearerToken = authHeader.slice(7).trim();
      if (bearerToken) {
        return { token: bearerToken, transport: 'bearer' };
      }
    }

    return null;
  }
}

