import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { MatchesProperty } from '../../../common/validators/match.validator';
import { STRONG_PASSWORD_MESSAGE, STRONG_PASSWORD_REGEX } from './register.dto';

export class ChangePasswordDto {
  @ApiProperty({ example: 'StrongPass@2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  currentPassword!: string;

  @ApiProperty({ example: 'NewStrongPass@2026' })
  @IsString()
  @Matches(STRONG_PASSWORD_REGEX, { message: STRONG_PASSWORD_MESSAGE })
  newPassword!: string;

  @ApiProperty({ example: 'NewStrongPass@2026' })
  @IsString()
  @MatchesProperty('newPassword', {
    message: 'confirmPassword must match newPassword',
  })
  confirmPassword!: string;
}

