import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ResendOtpDto {
  @ApiProperty({ description: 'Active challenge token for which to resend OTP' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  challengeToken!: string;
}

