// src/common/events/user-registered.event.ts
import { User } from "@prisma/client";

export class UserRegisteredEvent {
    constructor(
        public readonly user: Pick<User, 'id' | 'email' | 'firstName' | 'lastName'> // Envía solo los datos necesarios
    ) {}
}