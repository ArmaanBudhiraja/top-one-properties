import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { AccountStatus, UserRole } from '@prisma/client';
import type { Server, Socket } from 'socket.io';
import { StructuredLoggerService } from '../../common/logger/structured-logger.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ACCESS_COOKIE_NAME } from '../auth/guards/jwt-auth.guard';
import { RealtimeBusService } from '../realtime/realtime-bus.service';
import { MessagingService } from './messaging.service';

interface SocketAuthUser {
  userId: string;
  sessionId: string;
  role: UserRole;
  name: string;
}

const allowedOrigins = (process.env.WEB_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

@WebSocketGateway({
  namespace: '/messaging',
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
})
export class MessagingGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  // Per-user sliding window timestamps for WebSocket message rate limiting
  private readonly messageRateBuckets = new Map<string, number[]>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly messagingService: MessagingService,
    private readonly realtimeBus: RealtimeBusService,
    private readonly logger: StructuredLoggerService,
  ) {}

  afterInit(server: Server): void {
    this.realtimeBus.attachServer(server);
  }

  async handleConnection(client: Socket): Promise<void> {
    const user = await this.authenticateSocket(client);
    if (!user) {
      client.emit('auth:error', { message: 'Authentication required.' });
      client.disconnect(true);
      return;
    }

    client.data.user = user;
    await client.join(`user:${user.userId}`);

    this.logger.debug(
      { event: 'ws_connected', userId: user.userId, role: user.role },
      'MessagingGateway',
    );
  }

  handleDisconnect(client: Socket): void {
    const user = client.data?.user as SocketAuthUser | undefined;
    if (user) {
      this.logger.debug(
        { event: 'ws_disconnected', userId: user.userId },
        'MessagingGateway',
      );
    }
  }

  @SubscribeMessage('conversation:join')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    const user = this.getVerifiedUser(client);
    if (!user || !payload?.conversationId) {
      return { ok: false, error: 'Invalid join request.' };
    }

    try {
      await this.messagingService.verifyMembership(payload.conversationId, user);
      await client.join(`conversation:${payload.conversationId}`);
      return { ok: true, conversationId: payload.conversationId };
    } catch {
      return { ok: false, error: 'Conversation access denied.' };
    }
  }

  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string; body?: string },
  ) {
    const user = this.getVerifiedUser(client);
    if (!user) {
      return { ok: false, error: 'Unauthorized.' };
    }

    if (!payload?.conversationId || typeof payload.body !== 'string') {
      return { ok: false, error: 'conversationId and body are required.' };
    }

    if (!this.allowSocketMessage(user.userId)) {
      return {
        ok: false,
        error: 'Rate limit exceeded. Please wait before sending more messages.',
      };
    }

    try {
      const message = await this.messagingService.sendMessage({
        conversationId: payload.conversationId,
        actor: user,
        body: payload.body,
      });
      return { ok: true, message };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error ? err.message : 'Unable to send message.',
      };
    }
  }

  @SubscribeMessage('message:read')
  async handleMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    const user = this.getVerifiedUser(client);
    if (!user || !payload?.conversationId) {
      return { ok: false, error: 'Invalid request.' };
    }

    try {
      const res = await this.messagingService.markAsRead(
        payload.conversationId,
        user,
      );
      return { ok: true, ...res };
    } catch {
      return { ok: false, error: 'Conversation access denied.' };
    }
  }

  @SubscribeMessage('typing:update')
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string; isTyping?: boolean },
  ) {
    const user = this.getVerifiedUser(client);
    if (!user || !payload?.conversationId) return;

    try {
      await this.messagingService.verifyMembership(payload.conversationId, user);
      client.to(`conversation:${payload.conversationId}`).emit('typing:update', {
        conversationId: payload.conversationId,
        userId: user.userId,
        userName: user.name,
        isTyping: Boolean(payload.isTyping),
      });
    } catch {
      // Ignore unauthorized typing events
    }
  }

  private getVerifiedUser(client: Socket): SocketAuthUser | null {
    return (client.data?.user as SocketAuthUser | undefined) ?? null;
  }

  private allowSocketMessage(userId: string): boolean {
    const limit = Number(process.env.WS_MESSAGE_RATE_LIMIT || 20);
    const now = Date.now();
    const windowMs = 60_000;
    const recent = (this.messageRateBuckets.get(userId) || []).filter(
      (ts) => now - ts < windowMs,
    );

    if (recent.length >= limit) {
      this.messageRateBuckets.set(userId, recent);
      return false;
    }

    recent.push(now);
    this.messageRateBuckets.set(userId, recent);
    return true;
  }

  private async authenticateSocket(
    client: Socket,
  ): Promise<SocketAuthUser | null> {
    const token = this.extractSocketToken(client);
    if (!token) return null;

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        sid: string;
        typ: string;
      }>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });

      if (payload.typ !== 'access' || !payload.sub || !payload.sid) {
        return null;
      }

      const session = await this.prisma.session.findUnique({
        where: { id: payload.sid },
        include: {
          user: {
            select: {
              id: true,
              role: true,
              status: true,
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
        session.user.deletedAt !== null ||
        session.user.status !== AccountStatus.ACTIVE
      ) {
        return null;
      }

      return {
        userId: session.user.id,
        sessionId: session.id,
        role: session.user.role,
        name: session.user.name,
      };
    } catch {
      return null;
    }
  }

  private extractSocketToken(client: Socket): string | null {
    const cookieHeader = client.handshake.headers.cookie;
    if (cookieHeader) {
      for (const pair of cookieHeader.split(';')) {
        const idx = pair.indexOf('=');
        if (idx === -1) continue;
        const k = pair.slice(0, idx).trim();
        if (k === ACCESS_COOKIE_NAME) {
          return decodeURIComponent(pair.slice(idx + 1).trim());
        }
      }
    }

    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.trim();
    }

    const authHeader = client.handshake.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim() || null;
    }

    return null;
  }
}

