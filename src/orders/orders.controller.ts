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
import {
  BadRequestResponse,
  CreatedModelResponse,
  NotFoundResponse,
  OkArrayResponse,
  OkModelResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';
import { OrderResponseDto } from '../common/Swagger/responses/response.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Pedidos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  @CreatedModelResponse(OrderResponseDto, 'Pedido criado')
  @BadRequestResponse()
  @UnauthorizedResponse()
  create(@Body() input: CreateOrderDto, @Req() request: AuthenticatedRequest) {
    return this.orders.create(request.user.id, input);
  }

  @Get()
  @OkArrayResponse(OrderResponseDto, 'Pedidos do usuário autenticado')
  @UnauthorizedResponse()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.orders.findAllForUser(request.user.id);
  }

  @Get(':id')
  @ApiParam({
    name: 'id',
    description: 'UUID do pedido',
    format: 'uuid',
    example: '29611942-8e90-49f9-a4a6-79a2a6a9434a',
  })
  @OkModelResponse(OrderResponseDto, 'Detalhes de um pedido')
  @BadRequestResponse('O parâmetro id precisa ser um UUID válido')
  @UnauthorizedResponse()
  @NotFoundResponse()
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.orders.findOneForUser(id, request.user.id);
  }
}
