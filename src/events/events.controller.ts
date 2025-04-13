// src/modules/events/events.controller.ts
import { Controller, Get } from '@nestjs/common';
import { EventsService } from './events.service';
import { Public } from 'src/common/decorators/public.decorator';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Get('test')
  @Public() // Hace la ruta pública
  testEvent() {
    this.eventsService.emitTestEvent(); // Llama al servicio para emitir el evento
    return 'Event emitted!';
  }
}