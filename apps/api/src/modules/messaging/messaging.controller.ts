import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import {
  CreateConversationDto,
  MessagesQueryDto,
  SendMessageDto,
} from './dto/messaging.dto';
import { MessagingService } from './messaging.service';

@ApiTags('Messaging')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Controller('conversations')
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  @UseGuards(CsrfGuard)
  @Post()
  @ApiOperation({
    summary: 'Create or retrieve a private customer-owner conversation',
  })
  async getOrCreate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateConversationDto,
  ) {
    return this.messagingService.getOrCreateConversation(user, dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'List conversations available to the authenticated user sorted by recent activity',
  })
  async list(@CurrentUser() user: AuthenticatedUser) {
    return this.messagingService.listConversations(user);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Fetch paginated messages in a conversation' })
  async listMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') conversationId: string,
    @Query() query: MessagesQueryDto,
  ) {
    return this.messagingService.listMessages(conversationId, user, query);
  }

  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: process.env.NODE_ENV === 'test' ? 200 : 25, ttl: 60000 } })
  @Post(':id/messages')
  @ApiOperation({ summary: 'Send a message in a conversation' })
  async sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') conversationId: string,
    @Body() dto: SendMessageDto,
    @Req() req: Request,
  ) {
    return this.messagingService.sendMessage({
      conversationId,
      actor: user,
      body: dto.body,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    });
  }

  @UseGuards(CsrfGuard)
  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark unread messages in a conversation as read' })
  async markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') conversationId: string,
  ) {
    return this.messagingService.markAsRead(conversationId, user);
  }
}

