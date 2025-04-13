// src/modules/products/dto/available-filters.dto.ts
// (O interfaces/available-filters.interface.ts)

// Define la estructura de la respuesta para los filtros disponibles
export interface AvailableFilters { // <-- ¡Añade 'export'!
    brands: string[];
    attributes: Record<string, string[]>; // ej: { color: [...], talla: [...] }
    priceRange: { min: number; max: number };
    categories: { id: string; name: string }[];
}