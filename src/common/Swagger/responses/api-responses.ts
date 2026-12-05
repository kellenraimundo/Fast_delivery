import { applyDecorators } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from './response.dto';

const errorExample = (statusCode: number, error: string, message: string) => ({
  statusCode,
  message,
  error,
});

export const CreatedResponse = (description = 'Recurso criado') =>
  ApiCreatedResponse({ description });

export const OkResponse = (description = 'Requisição realizada') =>
  ApiOkResponse({ description });

export const CreatedModelResponse = (
  type: Function,
  description = 'Recurso criado',
) => ApiCreatedResponse({ description, type });

export const OkModelResponse = (
  type: Function,
  description = 'Requisição realizada',
) => ApiOkResponse({ description, type });

export const OkArrayResponse = (
  type: Function,
  description = 'Lista retornada',
) => ApiOkResponse({ description, type: [type] });

export const BadRequestResponse = (
  description = 'Dados inválidos ou requisição malformada',
) =>
  ApiBadRequestResponse({
    description,
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', 'Dados inválidos'),
  });

export const ConflictResponse = (
  description = 'Conflito com o estado atual do recurso',
) =>
  ApiConflictResponse({
    description,
    type: ErrorResponseDto,
    example: errorExample(
      409,
      'Conflict',
      'Conflito com o estado atual do recurso',
    ),
  });

export const BadGatewayResponse = (
  description = 'O gateway de pagamento rejeitou a solicitação',
) =>
  ApiBadGatewayResponse({
    description,
    type: ErrorResponseDto,
    example: errorExample(
      502,
      'Bad Gateway',
      'O gateway de pagamento rejeitou a solicitação',
    ),
  });

export const ServiceUnavailableResponse = (
  description = 'Gateway indisponível ou resultado inconclusivo',
) =>
  ApiServiceUnavailableResponse({
    description,
    type: ErrorResponseDto,
    example: errorExample(
      503,
      'Service Unavailable',
      'Serviço temporariamente indisponível',
    ),
  });

export const UnauthorizedResponse = () =>
  ApiUnauthorizedResponse({
    description: 'Token ausente, inválido ou expirado',
    type: ErrorResponseDto,
    example: errorExample(
      401,
      'Unauthorized',
      'Token ausente, inválido ou expirado',
    ),
  });

export const NotFoundResponse = (description = 'Recurso não encontrado') =>
  ApiNotFoundResponse({
    description,
    type: ErrorResponseDto,
    example: errorExample(404, 'Not Found', 'Recurso não encontrado'),
  });

export const ProtectedEndpoint = () =>
  applyDecorators(
    ApiUnauthorizedResponse({
      description: 'Token ausente, inválido ou expirado',
    }),
  );
