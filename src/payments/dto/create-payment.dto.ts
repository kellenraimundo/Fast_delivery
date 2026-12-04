import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumberString, IsOptional, IsString, IsUrl, Length, Matches, MaxLength } from 'class-validator';

export class CreatePaymentDto {
  @ApiProperty({ example: '49.90', description: 'Valor em moeda, com até duas casas decimais' })
  @IsNumberString({ no_symbols: false })
  @Matches(/^\d{1,10}(\.\d{1,2})?$/)
  amount: string;

  @ApiProperty({ example: 'BRL', minLength: 3, maxLength: 3 })
  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency: string;

  @ApiProperty({ example: 'Pedido de almoço' })
  @IsString()
  @MaxLength(128)
  subject: string;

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
