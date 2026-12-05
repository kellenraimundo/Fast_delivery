import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { SignInDto } from './dto/sign-in.dto';
import { SignUpDto } from './dto/sign-up.dto';
import {
  BadRequestResponse,
  ConflictResponse,
  CreatedModelResponse,
  OkModelResponse,
  UnauthorizedResponse,
} from '../common/Swagger/responses/api-responses';
import { AuthTokenResponseDto } from '../common/Swagger/responses/response.dto';

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('sign-up')
  @CreatedModelResponse(AuthTokenResponseDto, 'Conta criada e token emitido')
  @BadRequestResponse()
  @ConflictResponse('Já existe uma conta com este e-mail')
  signUp(@Body() input: SignUpDto) {
    return this.auth.signUp(input);
  }

  @Post('sign-in')
  @HttpCode(HttpStatus.OK)
  @OkModelResponse(AuthTokenResponseDto, 'Autenticação realizada')
  @BadRequestResponse()
  @UnauthorizedResponse()
  signIn(@Body() input: SignInDto) {
    return this.auth.signIn(input.email, input.password);
  }
}
