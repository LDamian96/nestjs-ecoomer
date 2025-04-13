// src/common/events/user-updated.event.ts
import { User } from '@prisma/client';
import { UpdateUserDto } from 'src/users/dto/update-user.dto';

/**
 * Evento emitido cuando un usuario es actualizado.
 */
export class UserUpdatedEvent {
    constructor(
        public readonly performingUserId: string, // ID del usuario que hizo el cambio (puede ser el mismo targetUserId)
        public readonly targetUserId: string,     // ID del usuario afectado
        public readonly changes: UpdateUserDto,   // Los datos que se intentaron actualizar (DTO)
        public readonly updatedUser: User,        // El estado final del usuario (sin password)
    ) {}
}