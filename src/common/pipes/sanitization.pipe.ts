// src/common/pipes/sanitization.pipe.ts
import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';
import * as sanitizeHtml from 'sanitize-html';

@Injectable()
export class SanitizationPipe implements PipeTransform {
  transform(value: any, metadata: ArgumentMetadata) {
    if (typeof value === 'object' && value !== null) {
        return this.sanitizeObject(value); // Sanitiza objetos
    } else if (typeof value === 'string') {
        return this.sanitizeString(value); // Sanitiza strings individuales
    }
    return value;
  }
    //Objetos
  private sanitizeObject(obj: any): any {
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        if (typeof obj[key] === 'string') {
          obj[key] = this.sanitizeString(obj[key]); // Sanitiza strings dentro del objeto
        } else if (typeof obj[key] === 'object' && obj[key] !== null) {
          obj[key] = this.sanitizeObject(obj[key]); // Recursividad para objetos anidados
        }
      }
    }
    return obj;
  }

  private sanitizeString(value: string): string {
    return sanitizeHtml(value, {
        allowedTags: [], // No permite ninguna etiqueta HTML por defecto
        allowedAttributes: {}, // No permite ningún atributo por defecto
        //Puedes personalizar las etiquetas
        // allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img']), // Permite etiquetas básicas + img
        // allowedAttributes: {
        //     ...sanitizeHtml.defaults.allowedAttributes,
        //       'img': ['src', 'alt'] // Permite src y alt para img
        // }
    });
  }
}