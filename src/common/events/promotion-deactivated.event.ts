import { Promotion } from '@prisma/client';
export class PromotionDeactivatedEvent {
  constructor(
    public readonly promotion: Promotion,
    public readonly performingUserId: string // Admin
  ) {}
}