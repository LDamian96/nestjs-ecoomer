// src/common/exceptions/exceptions.ts
import { HttpException, HttpStatus } from '@nestjs/common';

// Excepción base personalizada (opcional, pero recomendable)
export class CustomException extends HttpException {
  constructor(
    message: string | object, // Mensaje de error (string o objeto)
    error: string,            // Descripción del error (ej: "Not Found")
    status: HttpStatus,       // Código de estado HTTP
  ) {
    // La clave aquí es *construir correctamente el objeto* que se pasa a HttpException.
    const response = {
      statusCode: status,
      message: message,  //  El mensaje puede ser un string o un objeto
      error: error,      //  La descripción del error (ej: "Not Found")
    };
    super(response, status); // Pasamos el objeto *completo* y el status
  }
}

// Excepciones específicas
export class NotFoundExceptionCustom extends CustomException {
  constructor(message?: string | object) {
    super(message || 'Resource not found', 'Not Found', HttpStatus.NOT_FOUND);
  }
}

export class ForbiddenExceptionCustom extends CustomException {
  constructor(message?: string | object) {
    super(message || 'Insufficient permissions', 'Forbidden', HttpStatus.FORBIDDEN);
  }
}

export class UnauthorizedExceptionCustom extends CustomException {
  constructor(message?: string | object) {
    super(message || 'Unauthorized', 'Unauthorized', HttpStatus.UNAUTHORIZED);
  }
}

export class BadRequestExceptionCustom extends CustomException {
  constructor(message?: string | object) {
    super(message || 'Bad Request', 'Bad Request', HttpStatus.BAD_REQUEST);
  }
}

// ... otras excepciones personalizadas ...