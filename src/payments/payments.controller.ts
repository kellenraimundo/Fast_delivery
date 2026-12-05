import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';
import {
  BadGatewayResponse,
  BadRequestResponse,
  ConflictResponse,
  CreatedModelResponse,
  NotFoundResponse,
  OkArrayResponse,
  OkModelResponse,
  ServiceUnavailableResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';
import { PaymentResponseDto } from '../common/Swagger/responses/response.dto';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Pagamentos')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @CreatedModelResponse(
    PaymentResponseDto,
    'Pagamento criado no gateway Pagsmile',
  )
  @BadRequestResponse()
  @UnauthorizedResponse()
  @NotFoundResponse()
  @ConflictResponse()
  @BadGatewayResponse()
  @ServiceUnavailableResponse()
  create(
    @Body() input: CreatePaymentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.paymentsService.create(request.user.id, input);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @OkArrayResponse(PaymentResponseDto, 'Pagamentos do usuário autenticado')
  @UnauthorizedResponse()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.paymentsService.findAllForUser(request.user.id);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiParam({
    name: 'id',
    description: 'UUID do pagamento',
    format: 'uuid',
    example: 'f2eb49d3-88d8-4423-94dd-d47a1f70eab8',
  })
  @OkModelResponse(
    PaymentResponseDto,
    'Detalhes de um pagamento do usuário autenticado',
  )
  @BadRequestResponse('O parâmetro id precisa ser um UUID válido')
  @UnauthorizedResponse()
  @NotFoundResponse()
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.paymentsService.findOneForUser(id, request.user.id);
  }
}
