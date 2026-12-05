import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  OkModelResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';
import { UserProfileResponseDto } from '../common/Swagger/responses/response.dto';

type AuthenticatedRequest = Request & {
  user: { id: string; email: string; fullName: string };
};

@ApiTags('Usuários')
@ApiBearerAuth()
@Controller('users')
export class UsersProfileController {
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @OkModelResponse(UserProfileResponseDto, 'Dados do usuário autenticado')
  @UnauthorizedResponse()
  getProfile(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
