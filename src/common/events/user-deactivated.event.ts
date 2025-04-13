export class UserDeactivatedEvent {
    constructor(
      public readonly targetUserId: string,
      public readonly performingUserId: string // Quién lo desactivó (Admin)
    ) {}
  }