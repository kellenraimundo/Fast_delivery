import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import {
  BadRequestResponse,
  NotFoundResponse,
  OkModelResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';
import { WebhookAckResponseDto } from '../common/Swagger/responses/response.dto';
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
    example: 't=<unix_timestamp>,v2=<HMAC-SHA256_hex>',
  })
  @OkModelResponse(WebhookAckResponseDto, 'Notificação Pagsmile recebida')
  @BadRequestResponse()
  @UnauthorizedResponse()
  @NotFoundResponse()
  handle(
    @Body() body: PagsmileNotificationDto,
    @Req() request: Request & { rawBody?: Buffer },
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    return this.payments.processWebhook(body, request.rawBody, headers);
  }
}
