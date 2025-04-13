// src/support-tickets/support-tickets.controller.ts
import {
  Controller, Get, Post, Body, Patch, Param, Query,
  UseGuards, UseInterceptors, ParseUUIDPipe, Logger,
  HttpCode, HttpStatus, ForbiddenException
} from '@nestjs/common';
import { SupportTicketsService } from './support-tickets.service';
import { AddMessageDto } from './dto/add-message.dto';
import { FindTicketsDto } from './dto/find-tickets.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard'; // Ajusta ruta
import { RolesGuard } from '../common/guards/roles.guard';     // Ajusta ruta
import { Roles } from '../common/decorators/roles.decorator'; // Ajusta ruta
import { CurrentUser } from '../common/decorators/current-user.decorator'; // Ajusta ruta
import { Role, User, SupportTicket, TicketMessage } from '@prisma/client'; // Importa tipos Prisma
import { CsrfInterceptor } from '../common/interceptors/csrf.interceptor'; // Ajusta ruta
import { CreateTicketDto } from './dto/create-support-ticket.dto';
import { UpdateTicketDto } from './dto/update-support-ticket.dto';
// Importa la interfaz si la creas
// import { TicketWithMessages } from './interfaces/ticket-with-messages.interface';

/**
 * Controlador para gestionar tickets de soporte.
 */
@Controller('support-tickets')
@UseGuards(JwtAuthGuard) // Requiere autenticación para todas las rutas por defecto
@UseInterceptors(CsrfInterceptor) // Aplica CSRF a POST, PATCH, etc.
export class SupportTicketsController {
  private readonly logger = new Logger(SupportTicketsController.name);

  constructor(private readonly supportTicketsService: SupportTicketsService) {}

  /**
   * POST /api/support-tickets
   * Crea un nuevo ticket de soporte para el usuario autenticado.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: User,
    @Body() createTicketDto: CreateTicketDto,
  ): Promise<SupportTicket> {
    this.logger.log(`[${user.email}] Creando nuevo ticket de soporte. Asunto: ${createTicketDto.subject}`);
    // Pasamos userId al servicio. Los campos de invitado se ignoran si user existe.
    return this.supportTicketsService.create(createTicketDto, user.id);
  }

  /**
   * POST /api/support-tickets/:ticketId/messages
   * Añade un mensaje a un ticket existente.
   * Puede ser añadido por el dueño del ticket o por un administrador.
   */
  @Post(':ticketId/messages')
  @HttpCode(HttpStatus.CREATED)
  async addMessage(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @CurrentUser() user: User,
    @Body() addMessageDto: AddMessageDto,
  ): Promise<TicketMessage> {
    this.logger.log(`[${user.email}] Añadiendo mensaje al ticket ID: ${ticketId}`);
    // El servicio verificará si el usuario tiene permiso
    return this.supportTicketsService.addMessage(ticketId, user.id, addMessageDto, user.roles);
  }

  /**
   * GET /api/support-tickets
   * Obtiene la lista de tickets del usuario autenticado, paginada y filtrada.
   */
  @Get()
  async findUserTickets(
    @CurrentUser() user: User,
    @Query() findTicketsDto: FindTicketsDto,
  ): Promise<{ data: SupportTicket[], total: number }> {
    this.logger.log(`[${user.email}] Obteniendo sus tickets con filtros: ${JSON.stringify(findTicketsDto)}`);
    // Remueve userId del DTO si viene, para asegurar que solo vea los suyos
    delete findTicketsDto.userId;
    return this.supportTicketsService.findAllByUser(user.id, findTicketsDto);
  }

  /**
   * GET /api/support-tickets/admin/all
   * Obtiene TODOS los tickets (para Admin), paginados y filtrados.
   */
  @Get('admin/all')
  @Roles(Role.ADMIN) // Requiere Rol ADMIN
  @UseGuards(RolesGuard) // Aplica el guardia de roles específicamente aquí
  async findAllAdmin(
    @Query() findTicketsDto: FindTicketsDto,
  ): Promise<{ data: SupportTicket[], total: number }> {
    this.logger.log(`ADMIN - Obteniendo todos los tickets con filtros: ${JSON.stringify(findTicketsDto)}`);
    return this.supportTicketsService.findAllAdmin(findTicketsDto);
  }

  /**
   * GET /api/support-tickets/:id
   * Obtiene un ticket específico con sus mensajes.
   * Accesible por el dueño del ticket o por un administrador.
   */
  @Get(':id')
  async findOne(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SupportTicket & { messages: TicketMessage[] }> { // Tipo de retorno específico
    this.logger.log(`[${user.email}] Obteniendo ticket detallado ID: ${id}`);
    // El servicio verifica permisos
    return this.supportTicketsService.findOne(id, user);
  }

  /**
   * PATCH /api/support-tickets/:id
   * Actualiza el estado o prioridad de un ticket (Solo ADMIN).
   */
  @Patch(':id')
  @Roles(Role.ADMIN) // Requiere Rol ADMIN
  @UseGuards(RolesGuard) // Aplica el guardia de roles
  async updateTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateTicketDto: UpdateTicketDto,
  ): Promise<SupportTicket> {
    this.logger.log(`ADMIN - Actualizando ticket ID: ${id} con datos: ${JSON.stringify(updateTicketDto)}`);
    return this.supportTicketsService.updateTicketAdmin(id, updateTicketDto);
  }

  // Nota: No se incluye un endpoint DELETE ya que los tickets usualmente se cierran, no se eliminan.
}