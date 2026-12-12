import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { MatchesProperty } from '../../../common/validators/match.validator';
import { STRONG_PASSWORD_MESSAGE, STRONG_PASSWORD_REGEX } from './register.dto';

export class ResetPasswordDto {
  @ApiProperty({ example: 'aarav.sharma@example.com' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(254)
  identifier!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be a 6-digit code.' })
  otp!: string;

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

