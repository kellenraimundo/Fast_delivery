import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUrl, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { IsCpf } from '../../common/validators/is-cpf.validator';

export class PaymentCustomerDto {
  @ApiProperty({ example: '529.982.247-25' })
  @IsString()
  @IsCpf()
  identifyNumber: string;
}

export class CreatePaymentDto {
  @ApiProperty({ example: '29611942-8e90-49f9-a4a6-79a2a6a9434a' })
  @IsString()
  @IsUUID()
  orderId: string;

  @ApiProperty({ example: 'https://loja.example.com/pagamento/retorno' })
  @IsUrl({ require_protocol: true })
  returnUrl: string;

  @ApiProperty({ type: PaymentCustomerDto })
  @ValidateNested()
  @Type(() => PaymentCustomerDto)
  customer: PaymentCustomerDto;

  @ApiPropertyOptional({ example: 'PIX', enum: ['PIX', 'CreditCard'] })
  @IsOptional()
  @IsIn(['PIX', 'CreditCard'])
  method?: 'PIX' | 'CreditCard';

  @ApiPropertyOptional({ example: 'Pedido #1234' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  content?: string;
}
