import { Controller, Get, Param, ParseUUIDPipe, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { HistoryService } from './history.service';
import { NotFoundResponse, OkResponse, UnauthorizedResponse } from '../common/Swagger/responses/api-responses';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Histórico')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('history')
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Get()
  @OkResponse('Histórico do usuário autenticado')
  @UnauthorizedResponse()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.historyService.findAllForUser(request.user.id);
  }

  @Get(':id')
  @OkResponse('Notificação do histórico')
  @UnauthorizedResponse()
  @NotFoundResponse()
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.historyService.findOneForUser(id, request.user.id);
  }
}
