export class ProductDeactivatedEvent {
    constructor(
      public readonly productId: string,
      public readonly performingUserId: string | null // Quién lo desactivó (puede ser null si es sistema?)
    ) {}
  }