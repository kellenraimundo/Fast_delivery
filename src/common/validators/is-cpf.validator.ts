import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'isCpf', async: false })
export class IsCpfConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    const digits = value.replace(/\D/g, '');
    if (digits.length !== 11 || /^([0-9])\1{10}$/.test(digits)) return false;

    const calculateDigit = (length: number, initialWeight: number) => {
      let sum = 0;
      for (let index = 0; index < length; index++) {
        sum += Number(digits[index]) * (initialWeight - index);
      }
      const remainder = (sum * 10) % 11;
      return remainder === 10 ? 0 : remainder;
    };

    return (
      calculateDigit(9, 10) === Number(digits[9]) &&
      calculateDigit(10, 11) === Number(digits[10])
    );
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property} deve ser um CPF válido`;
  }
}

export function IsCpf(options?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyKey: string | symbol) => {
    registerDecorator({
      target: target.constructor,
      propertyName: propertyKey.toString(),
      options,
      validator: IsCpfConstraint,
    });
  };
}
