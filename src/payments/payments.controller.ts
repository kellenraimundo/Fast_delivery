import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';
import {
  CreatedResponse,
  NotFoundResponse,
  OkResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Pagamentos')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @CreatedResponse('Pagamento criado no gateway Pagsmile')
  @UnauthorizedResponse()
  create(@Body() input: CreatePaymentDto, @Req() request: AuthenticatedRequest) {
    return this.paymentsService.create(request.user.id, input);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @OkResponse('Pagamentos do usuário autenticado')
  @UnauthorizedResponse()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.paymentsService.findAllForUser(request.user.id);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @OkResponse('Detalhes de um pagamento do usuário autenticado')
  @UnauthorizedResponse()
  @NotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.paymentsService.findOneForUser(id, request.user.id);
  }

}
