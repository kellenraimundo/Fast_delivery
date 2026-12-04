import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CreatedResponse,
  NotFoundResponse,
  OkResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';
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
  @CreatedResponse('Pedido criado')
  @UnauthorizedResponse()
  create(@Body() input: CreateOrderDto, @Req() request: AuthenticatedRequest) {
    return this.orders.create(request.user.id, input);
  }

  @Get()
  @OkResponse('Pedidos do usuário autenticado')
  @UnauthorizedResponse()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.orders.findAllForUser(request.user.id);
  }

  @Get(':id')
  @OkResponse('Detalhes de um pedido')
  @UnauthorizedResponse()
  @NotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.orders.findOneForUser(id, request.user.id);
  }
}
