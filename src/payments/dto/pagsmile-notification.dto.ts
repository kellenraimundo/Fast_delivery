import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class PagsmileNotificationDto {
  @ApiProperty({ example: '1234567890123456' })
  @IsString()
  @MaxLength(32)
  app_id: string;

  @ApiProperty({ example: 'FD2E94D6A20254B598B3BE8E6DF7F6356' })
  @IsString()
  @MaxLength(64)
  out_trade_no: string;

  @ApiProperty({ example: 'S26060100001' })
  @IsString()
  @MaxLength(128)
  trade_no: string;

  @ApiProperty({ example: 'SUCCESS' })
  @IsString()
  @MaxLength(64)
  trade_status: string;

  @ApiProperty({ example: '49.90' })
  @IsString()
  @MaxLength(32)
  amount: string;

  @ApiProperty({ example: 'BRL' })
  @IsString()
  @MaxLength(3)
  currency: string;

  @ApiProperty({ example: '2026-12-03 18:30:00' })
  @IsString()
  @MaxLength(32)
  timestamp: string;
}
