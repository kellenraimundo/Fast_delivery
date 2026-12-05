import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { HistoryService } from './history.service';
import {
  BadRequestResponse,
  NotFoundResponse,
  OkArrayResponse,
  OkModelResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';
import { HistoryResponseDto } from '../common/Swagger/responses/response.dto';

type AuthenticatedRequest = Request & { user: { id: string } };

@ApiTags('Histórico')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('history')
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Get()
  @OkArrayResponse(HistoryResponseDto, 'Histórico do usuário autenticado')
  @UnauthorizedResponse()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.historyService.findAllForUser(request.user.id);
  }

  @Get(':id')
  @ApiParam({
    name: 'id',
    description: 'UUID do evento de histórico',
    format: 'uuid',
    example: '6bd23290-0992-428f-91af-64e1395d6db8',
  })
  @OkModelResponse(HistoryResponseDto, 'Notificação do histórico')
  @BadRequestResponse('O parâmetro id precisa ser um UUID válido')
  @UnauthorizedResponse()
  @NotFoundResponse()
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.historyService.findOneForUser(id, request.user.id);
  }
}
