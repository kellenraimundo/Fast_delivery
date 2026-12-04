import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, IsUUID, MaxLength } from 'class-validator';

export class CreatePaymentDto {
  @ApiProperty({ example: '29611942-8e90-49f9-a4a6-79a2a6a9434a' })
  @IsString()
  @IsUUID()
  orderId: string;

  @ApiProperty({ example: 'https://loja.example.com/pagamento/retorno' })
  @IsUrl({ require_protocol: true })
  returnUrl: string;

  @ApiPropertyOptional({ example: 'PIX' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  method?: string;

  @ApiPropertyOptional({ example: 'Pedido #1234' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  content?: string;
}
