// src/common/utils/helpers.ts
import { v4 as uuidv4 } from 'uuid';

//Función para generar un slug, recibe un string y retorna un string en formato slug, minusculas sin espacios, acentos ni caracteres especiales.
function slugify(text: string): string {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .normalize('NFD') // Normalizar caracteres Unicode
        .replace(/[\u0300-\u036f]/g, '') // Remover acentos
        .replace(/[^a-z0-9]+/g, '-') // Reemplazar caracteres no alfanuméricos por guiones
        .replace(/^-+|-+$/g, ''); // Remover guiones al inicio y al final
}
//Función para validar el rut Chileno. Recibe un string y retorna true si es válido o false en caso contrario.
function validateCLIRUT(rutCompleto: string): boolean {
    if (!/^[0-9]+[-|‐]{1}[0-9kK]{1}$/.test(rutCompleto)) {
        return false;
    }
    const tmp = rutCompleto.split('-');
    let digv = tmp[1];
    const rut = tmp[0];
    if (digv == 'K') digv = 'k';
    return (dv(rut) == digv);

    function dv(T: string): string { // El tipo de retorno ahora es string
        let M = 0, S = 1;
        // El ciclo for ahora itera sobre los números, no sobre strings
        for (; +T; T = Math.floor(+T / 10).toString()) { // Convierte T a número antes de la comparación y al dividir
            S = (S + +T % 10 * (9 - M++ % 6)) % 11;
        }

        return S ? (S - 1).toString() : 'k'; // Siempre retorna un string
    }
}
//Para generar un UUID
const generateUUID = (): string => {
    return uuidv4();
};

//Funcion para obtener un numero random entre min y max, incluyendo min y max
const getRandomNumber = (min: number, max: number): number => {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}


// Exporta las funciones
export { slugify, validateCLIRUT, generateUUID, getRandomNumber };