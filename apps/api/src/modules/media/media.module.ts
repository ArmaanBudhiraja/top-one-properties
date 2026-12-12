import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminMediaController } from './admin-media.controller';
import {
  LocalMediaStorageAdapter,
  MEDIA_STORAGE_ADAPTER,
} from './media-storage.adapter';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

@Module({
  imports: [AuthModule],
  controllers: [MediaController, AdminMediaController],
  providers: [
    LocalMediaStorageAdapter,
    {
      provide: MEDIA_STORAGE_ADAPTER,
      useExisting: LocalMediaStorageAdapter,
    },
    MediaService,
  ],
  exports: [MediaService],
})
export class MediaModule {}

