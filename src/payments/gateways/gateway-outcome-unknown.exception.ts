import { ServiceUnavailableException } from '@nestjs/common';

export class GatewayOutcomeUnknownException extends ServiceUnavailableException {
  constructor(message = 'Não foi possível confirmar a resposta do gateway Pagsmile') {
    super(message);
  }
}
