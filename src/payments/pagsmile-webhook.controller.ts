import { Body, Controller, Headers, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { OkResponse, UnauthorizedResponse } from '../common/Swagger/responses/api-responses';
import { PagsmileNotificationDto } from './dto/pagsmile-notification.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Webhooks')
@Controller('webhooks')
export class PagsmileWebhookController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('pagsmile')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({
    name: 'Pagsmile-Signature',
    description: 'Assinatura HMAC-SHA256 do corpo original da notificação',
    required: true,
    example: 't=1796428099,v2=190e06a3a04a09344407d017636953a2484a80042625acd1363325f556142843',
  })
  @OkResponse('Notificação Pagsmile recebida')
  @UnauthorizedResponse()
  handle(
    @Body() body: PagsmileNotificationDto,
    @Req() request: Request & { rawBody?: Buffer },
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.payments.processWebhook(body, request.rawBody, headers);
  }
}
