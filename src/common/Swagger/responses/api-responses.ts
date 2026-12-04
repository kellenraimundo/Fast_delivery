import { applyDecorators } from '@nestjs/common';
import { ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';

export const CreatedResponse = (description = 'Recurso criado') =>
  ApiCreatedResponse({ description });

export const OkResponse = (description = 'Requisição realizada') =>
  ApiOkResponse({ description });

export const UnauthorizedResponse = () =>
  ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' });

export const NotFoundResponse = () =>
  ApiNotFoundResponse({ description: 'Recurso não encontrado' });

export const ProtectedEndpoint = () => applyDecorators(
  ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' }),
);
