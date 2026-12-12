import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class VerifyOtpChallengeDto {
  @ApiProperty({ description: 'Opaque challenge token returned by register/login' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  challengeToken!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be a 6-digit code.' })
  otp!: string;
}

