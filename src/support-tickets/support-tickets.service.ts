// src/support-tickets/support-tickets.service.ts
import {
  Injectable, Logger, NotFoundException, BadRequestException,
  InternalServerErrorException, ForbiddenException
} from '@nestjs/common';
import { PrismaService } from 'prisma.service'; // Ajusta ruta
import { AddMessageDto } from './dto/add-message.dto';
import { FindTicketsDto } from './dto/find-tickets.dto';
import { SupportTicket, TicketMessage, Prisma, User, Role, TicketStatus, TicketPriority } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service'; // Ajusta ruta
import { CreateTicketDto } from './dto/create-support-ticket.dto';
import { NotFoundExceptionCustom } from 'src/common/exceptions/exceptions';
import { UpdateTicketDto } from './dto/update-support-ticket.dto';
// Podrías definir una interfaz para Ticket con mensajes y usuario parcial
// import { TicketWithMessages } from './interfaces/ticket-with-messages.interface';

@Injectable()
export class SupportTicketsService {
  private readonly logger = new Logger(SupportTicketsService.name);

  constructor(
      private prisma: PrismaService,
      // Inyecta NotificationsService para notificar (si es necesario)
      private notificationsService: NotificationsService
    ) {}

  /**
   * Crea un nuevo ticket de soporte.
   * @param createTicketDto - Datos del ticket.
   * @param userId - ID del usuario autenticado (opcional, si no es invitado).
   * @returns El ticket creado.
   */
  async create(createTicketDto: CreateTicketDto, userId?: string): Promise<SupportTicket> {
    const { subject, description, guestName, guestEmail } = createTicketDto;
    this.logger.debug(`Creando ticket. UserID: ${userId ?? 'Invitado'}, Asunto: ${subject}`);

    // Validar si es invitado y faltan datos
    if (!userId && (!guestName || !guestEmail)) {
      throw new BadRequestException('Se requiere nombre y correo electrónico para crear un ticket como invitado.');
    }

    try {
      const ticketData: Prisma.SupportTicketCreateInput = {
        subject,
        description,
        status: TicketStatus.OPEN, // Estado inicial
        priority: TicketPriority.MEDIUM, // Prioridad por defecto
        // Conectar con usuario si existe, si no, dejar null
        user: userId ? { connect: { id: userId } } : undefined,
        // Podríamos guardar guestName/guestEmail en campos dedicados o en description/notes
        // Por ahora, asumimos que la lógica de notificación usará guestEmail si userId es null.
      };

      const ticket = await this.prisma.supportTicket.create({
        data: ticketData,
        include: { user: { select: { email: true, firstName: true }} } // Incluir datos para notificación
      });

      this.logger.log(`Ticket creado con ID: ${ticket.id} por ${userId ?? guestEmail}`);

      // TODO: Notificar al equipo de soporte (y al usuario si es invitado?)
      // await this.notificationsService.notifySupportNewTicket(ticket);
      // if (guestEmail) { await this.notificationsService.sendTicketConfirmationGuest(ticket, guestEmail); }

      return ticket;
    } catch (error) {
      this.logger.error(`Error creando ticket: ${error.message}`, error.stack);
       if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
           throw new BadRequestException('Usuario inválido al crear ticket.');
       }
      throw new InternalServerErrorException('No se pudo crear el ticket de soporte.');
    }
  }

  /**
   * Añade un mensaje a un ticket existente.
   * @param ticketId - ID del ticket.
   * @param senderUserId - ID del usuario que envía el mensaje (puede ser el dueño o un admin).
   * @param addMessageDto - DTO con el contenido del mensaje.
   * @param senderRoles - Roles del usuario que envía el mensaje.
   * @returns El mensaje creado.
   */
  async addMessage(
    ticketId: string,
    senderUserId: string, // ID del usuario logueado (sea dueño o admin)
    addMessageDto: AddMessageDto,
    senderRoles: Role[]
  ): Promise<TicketMessage> {
    const { message } = addMessageDto;
    this.logger.debug(`Usuario ID ${senderUserId} añadiendo mensaje al ticket ID ${ticketId}`);

    // 1. Validar que el ticket exista
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true, userId: true, status: true }, // Selecciona campos necesarios
    });
    if (!ticket) {
      throw new NotFoundExceptionCustom(`Ticket con ID "${ticketId}" no encontrado.`);
    }

    // 2. Verificar permisos: O es el dueño del ticket o es un admin
    const isAdmin = senderRoles.includes(Role.ADMIN);
    if (ticket.userId !== senderUserId && !isAdmin) {
      this.logger.warn(`Usuario ${senderUserId} intentó añadir mensaje a ticket ${ticketId} ajeno.`);
      throw new ForbiddenException('No tienes permiso para añadir mensajes a este ticket.');
    }

    // 3. Determinar el nuevo estado del ticket basado en quién responde
    let newTicketStatus: TicketStatus | undefined = undefined;
    if (isAdmin && ticket.status !== TicketStatus.RESOLVED && ticket.status !== TicketStatus.CLOSED) {
        // Si admin responde, y no está resuelto/cerrado -> poner en espera del cliente
        newTicketStatus = TicketStatus.WAITING_FOR_CUSTOMER;
    } else if (ticket.userId === senderUserId && ticket.status !== TicketStatus.RESOLVED && ticket.status !== TicketStatus.CLOSED) {
        // Si usuario responde, y no está resuelto/cerrado -> poner en espera del agente
         newTicketStatus = TicketStatus.WAITING_FOR_AGENT; // O IN_PROGRESS si es más apropiado
    }

    try {
       // Usar transacción para crear mensaje y actualizar estado del ticket
       const createdMessage = await this.prisma.$transaction(async (tx) => {
           const msg = await tx.ticketMessage.create({
               data: {
                   message,
                   supportTicketId: ticketId,
                   userId: senderUserId, // El ID del que envía el mensaje
                   // isRead se manejaría cuando el *otro* participante lo vea
               },
               include: { user: { select: { firstName: true, lastName: true, roles: true }}} // Incluir remitente
           });

           if (newTicketStatus) {
               await tx.supportTicket.update({
                   where: { id: ticketId },
                   data: { status: newTicketStatus }
               });
               this.logger.log(`Estado del ticket ${ticketId} actualizado a ${newTicketStatus}`);
           }
           return msg;
       });

      this.logger.log(`Mensaje añadido al ticket ${ticketId} por usuario ${senderUserId}`);

      // TODO: Notificar al participante opuesto sobre el nuevo mensaje
      // if (isAdmin && ticket.userId) { /* Notificar al usuario ticket.userId */ }
      // else if (!isAdmin) { /* Notificar a los administradores/agente asignado */ }
      // await this.notificationsService.notifyNewTicketMessage(...)

      return createdMessage;

    } catch (error) {
      this.logger.error(`Error añadiendo mensaje al ticket ${ticketId}: ${error.message}`, error.stack);
      throw new InternalServerErrorException('No se pudo añadir el mensaje.');
    }
  }

  /**
   * Obtiene todos los tickets de un usuario específico, paginados.
   */
  async findAllByUser(userId: string, findTicketsDto: FindTicketsDto): Promise<{ data: SupportTicket[], total: number }> {
    const { page = 1, per_page = 15, status, priority, orderBy = 'updatedAt', order = 'desc' } = findTicketsDto;
    const skip = (page - 1) * per_page;
    const take = per_page;

    this.logger.debug(`Usuario ID ${userId} - Obteniendo sus tickets con filtros: ${JSON.stringify(findTicketsDto)}`);

    const where: Prisma.SupportTicketWhereInput = {
      userId: userId, // Filtro principal por usuario
      ...(status && { status }),
      ...(priority && { priority }),
    };

    const sortOrder: Prisma.SortOrder = order;
    const validOrderBy: Array<keyof Prisma.SupportTicketOrderByWithRelationInput> = ['createdAt', 'updatedAt', 'status', 'priority'];
    const sortBy = validOrderBy.includes(orderBy as any) ? orderBy : 'updatedAt';

    try {
       const [tickets, total] = await this.prisma.$transaction([
         this.prisma.supportTicket.findMany({
           where,
           skip,
           take,
           orderBy: { [sortBy]: sortOrder },
           include: {
             _count: { select: { messages: true } } // Contar mensajes
             // Podrías incluir el último mensaje como preview
             // messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { message: true, createdAt: true } }
           }
         }),
         this.prisma.supportTicket.count({ where })
       ]);
       this.logger.log(`Encontrados ${tickets.length} tickets para usuario ${userId} (Total: ${total})`);
       return { data: tickets, total };
    } catch (error) {
        this.logger.error(`Error obteniendo tickets para usuario ${userId}: ${error.message}`, error.stack);
        throw new InternalServerErrorException('No se pudieron obtener los tickets.');
    }
  }

  /**
   * Obtiene todos los tickets (para Admin), paginados y filtrados.
   */
  async findAllAdmin(findTicketsDto: FindTicketsDto): Promise<{ data: SupportTicket[], total: number }> {
     const { page = 1, per_page = 15, status, priority, userId, orderBy = 'updatedAt', order = 'desc' } = findTicketsDto;
     const skip = (page - 1) * per_page;
     const take = per_page;

     this.logger.debug(`ADMIN - Obteniendo todos los tickets con filtros: ${JSON.stringify(findTicketsDto)}`);

     const where: Prisma.SupportTicketWhereInput = {
       ...(status && { status }),
       ...(priority && { priority }),
       ...(userId && { userId }), // Filtro por usuario si se proporciona
     };

     const sortOrder: Prisma.SortOrder = order;
     const validOrderBy: Array<keyof Prisma.SupportTicketOrderByWithRelationInput> = ['createdAt', 'updatedAt', 'status', 'priority'];
     const sortBy = validOrderBy.includes(orderBy as any) ? orderBy : 'updatedAt';

    try {
        const [tickets, total] = await this.prisma.$transaction([
            this.prisma.supportTicket.findMany({
            where,
            skip,
            take,
            orderBy: { [sortBy]: sortOrder },
            include: {
                user: { select: { id: true, email: true, firstName: true } }, // Datos del usuario asociado
                _count: { select: { messages: true } }
            }
            }),
            this.prisma.supportTicket.count({ where })
        ]);
        this.logger.log(`ADMIN - Encontrados ${tickets.length} tickets (Total: ${total})`);
        return { data: tickets, total };
    } catch (error) {
         this.logger.error(`ADMIN - Error obteniendo todos los tickets: ${error.message}`, error.stack);
         throw new InternalServerErrorException('No se pudieron obtener los tickets.');
    }
  }

  /**
   * Obtiene un ticket específico con todos sus mensajes.
   * Verifica permisos (dueño o Admin).
   */
  async findOne(id: string, user: User): Promise<SupportTicket & { messages: TicketMessage[] }> {
    this.logger.debug(`Usuario ID ${user.id} - Obteniendo ticket detallado ID: ${id}`);
    try {
        const ticket = await this.prisma.supportTicket.findUniqueOrThrow({
            where: { id },
            include: {
                messages: {
                    orderBy: { createdAt: 'asc' }, // Mensajes en orden cronológico
                    include: { // Incluir info básica del remitente del mensaje
                        user: { select: { id: true, firstName: true, lastName: true, roles: true } }
                    }
                },
                user: { // Info del creador del ticket (si no es invitado)
                    select: { id: true, email: true, firstName: true, lastName: true }
                }
            }
        });

        // Verificar permisos
        const isAdmin = user.roles.includes(Role.ADMIN);
        // Permite si es admin O si el ticket no tiene usuario (invitado) O si el ticket pertenece al usuario
        if (!isAdmin && ticket.userId && ticket.userId !== user.id) {
             this.logger.warn(`Usuario ${user.id} intentó acceder a ticket ${id} ajeno.`);
             throw new ForbiddenException('No tienes permiso para ver este ticket.');
        }

        // TODO: Implementar lógica para marcar mensajes como leídos si es necesario
        // await this.prisma.ticketMessage.updateMany({ where: { ticketId: id, userId: { not: user.id }, isRead: false }, data: { isRead: true }});

        this.logger.log(`Ticket ID ${id} obtenido exitosamente.`);
        return ticket;

    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
           throw new NotFoundExceptionCustom(`Ticket con ID "${id}" no encontrado.`);
        }
         if (error instanceof ForbiddenException) throw error; // Relanzar error de permisos
        this.logger.error(`Error buscando ticket detallado ID ${id}: ${error.message}`, error.stack);
        throw new InternalServerErrorException('No se pudo obtener el ticket.');
    }
  }

  /**
   * Actualiza el estado o prioridad de un ticket (Admin).
   */
  async updateTicketAdmin(id: string, updateTicketDto: UpdateTicketDto): Promise<SupportTicket> {
    this.logger.log(`ADMIN - Actualizando ticket ID: ${id} con datos: ${JSON.stringify(updateTicketDto)}`);
    const { status, priority } = updateTicketDto;

    // Validar que al menos se envíe un campo para actualizar
    if (status === undefined && priority === undefined) {
        throw new BadRequestException('Se requiere al menos un campo (status o priority) para actualizar.');
    }

    try {
        // Verificar que el ticket existe antes de actualizar
        const ticketExists = await this.prisma.supportTicket.findUnique({ where: { id }, select: { id: true }});
        if (!ticketExists) {
             throw new NotFoundExceptionCustom(`Ticket con ID "${id}" no encontrado.`);
        }

        const updatedTicket = await this.prisma.supportTicket.update({
            where: { id },
            data: {
                ...(status && { status }), // Actualiza si se proporciona
                ...(priority && { priority }), // Actualiza si se proporciona
            },
             include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } // Incluir datos para posible notificación
        });

        this.logger.log(`Ticket ID ${id} actualizado exitosamente.`);
        // TODO: Emitir evento 'ticket.status.updated' o 'ticket.priority.updated'
        // await this.notificationsService.notifyUserTicketUpdate(updatedTicket);

        return updatedTicket;

    } catch (error) {
         this.logger.error(`ADMIN - Error actualizando ticket ID ${id}: ${error.message}`, error.stack);
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
            throw new NotFoundExceptionCustom(`Ticket con ID "${id}" no encontrado durante la actualización.`);
         }
         throw new InternalServerErrorException('No se pudo actualizar el ticket.');
    }
  }

  // No implementamos un 'remove' para tickets, usualmente se 'cierran' (status: CLOSED)
}