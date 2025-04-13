// src/common/pipes/validation.pipe.ts
import {
  PipeTransform,
  Injectable,
  ArgumentMetadata,
  BadRequestException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

@Injectable()
export class ValidationPipe implements PipeTransform<any> {
  async transform(value: any, { metatype }: ArgumentMetadata) {
    if (!metatype || !this.toValidate(metatype)) {
      return value;
    }

    const object = plainToInstance(metatype, value);
    const errors = await validate(object);

    if (errors.length > 0) {
        const formattedErrors = this.formatErrors(errors); // Formatea los errores
        throw new BadRequestException(formattedErrors); // Lanza una excepción con los errores formateados
    }
    return object;
  }

  private toValidate(metatype: Function): boolean {
    const types: Function[] = [String, Boolean, Number, Array, Object];
    return !types.includes(metatype);
  }
  //Formateamos el Error
  private formatErrors(errors: any[]) {
    return errors.map(err => {
        let constraints: string[] = [];
        for (const property in err.constraints) {
            constraints.push(err.constraints[property]);
        }
        return {
            field: err.property, // El campo que falló
            messages: constraints // Los mensajes de error
        };
    });
  }
}