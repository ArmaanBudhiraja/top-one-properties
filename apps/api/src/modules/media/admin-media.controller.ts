import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Request } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CsrfGuard } from '../auth/guards/csrf.guard';
import { ReorderMediaDto, UpdateMediaMetadataDto } from './dto/media.dto';
import { MAX_IMAGE_UPLOAD_BYTES, MediaService } from './media.service';

@ApiTags('Owner Admin Media')
@ApiCookieAuth('topone_access')
@ApiBearerAuth()
@Roles(UserRole.OWNER_ADMIN)
@UseGuards(CsrfGuard)
@Controller('admin/properties/:propertyId/media')
export class AdminMediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_IMAGE_UPLOAD_BYTES,
        files: 1,
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Upload verified property image (OWNER_ADMIN only)',
  })
  async uploadImage(
    @Param('propertyId') propertyId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('altText') altText: string | undefined,
    @Body('isPrimary') isPrimary: string | undefined,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.mediaService.uploadPropertyImage({
      propertyId,
      actorId: owner.userId,
      file,
      altText,
      isPrimary: isPrimary === 'true',
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    });
  }

  @Patch('reorder')
  @ApiOperation({ summary: 'Reorder property media items (OWNER_ADMIN only)' })
  async reorder(
    @Param('propertyId') propertyId: string,
    @Body() body: ReorderMediaDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.mediaService.reorderMedia({
      propertyId,
      mediaIds: body.mediaIds,
      actorId: owner.userId,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    });
  }

  @Patch(':mediaId/primary')
  @ApiOperation({ summary: 'Set cover image for property (OWNER_ADMIN only)' })
  async setPrimary(
    @Param('propertyId') propertyId: string,
    @Param('mediaId') mediaId: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.mediaService.setPrimaryMedia({
      propertyId,
      mediaId,
      actorId: owner.userId,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    });
  }

  @Patch(':mediaId')
  @ApiOperation({ summary: 'Update media alt text or sort order (OWNER_ADMIN only)' })
  async updateMetadata(
    @Param('propertyId') propertyId: string,
    @Param('mediaId') mediaId: string,
    @Body() body: UpdateMediaMetadataDto,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.mediaService.updateMediaMetadata({
      propertyId,
      mediaId,
      altText: body.altText,
      sortOrder: body.sortOrder,
      actorId: owner.userId,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    });
  }

  @Delete(':mediaId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete property media item (OWNER_ADMIN only)' })
  async deleteMedia(
    @Param('propertyId') propertyId: string,
    @Param('mediaId') mediaId: string,
    @CurrentUser() owner: AuthenticatedUser,
    @Req() req: Request,
  ) {
    await this.mediaService.deletePropertyMedia({
      propertyId,
      mediaId,
      actorId: owner.userId,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
    });
    return { message: 'Media deleted successfully.' };
  }
}

