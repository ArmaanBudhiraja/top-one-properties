import {
  Controller,
  Get,
  Param,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AccountStatus, UserRole } from '@prisma/client';
import { Request, Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { Public } from '../auth/decorators/public.decorator';
import { ACCESS_COOKIE_NAME } from '../auth/guards/jwt-auth.guard';
import { MediaService } from './media.service';

@ApiTags('Media')
@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private async resolveCallerRole(req: Request): Promise<UserRole | null> {
    const cookieToken = req.cookies?.[ACCESS_COOKIE_NAME] as
      | string
      | undefined;
    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;
    const token = cookieToken || bearer;
    if (!token) return null;

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        sid: string;
        typ: string;
      }>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
      if (payload.typ !== 'access') return null;
      const session = await this.prisma.session.findUnique({
        where: { id: payload.sid },
        include: {
          user: { select: { role: true, status: true, deletedAt: true } },
        },
      });
      if (
        !session ||
        session.revokedAt !== null ||
        session.expiresAt <= new Date() ||
        session.user.deletedAt !== null ||
        session.user.status !== AccountStatus.ACTIVE
      ) {
        return null;
      }
      return session.user.role;
    } catch {
      return null;
    }
  }

  @Public()
  @Get('files/:filename')
  @ApiOperation({
    summary:
      'Serve property media securely (blocks unpublished listing media for non-owners)',
  })
  async serveFile(
    @Param('filename') filename: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const callerRole = await this.resolveCallerRole(req);
    const file = await this.mediaService.getControlledFileStream(
      filename,
      callerRole,
    );

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Cache-Control',
      file.isPublished ? 'public, max-age=3600' : 'private, no-store',
    );

    return new StreamableFile(file.stream);
  }
}

