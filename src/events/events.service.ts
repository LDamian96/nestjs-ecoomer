// src/modules/events/events.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter'; // Importa EventEmitter2 y OnEvent

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(private eventEmitter: EventEmitter2) {} // Inyecta EventEmitter2

  emitTestEvent() {
    this.logger.debug('Emitting test.event');
    this.eventEmitter.emit('test.event', { message: 'Hello from event!' }); // Emite un evento simple
  }

  @OnEvent('test.event') // Escucha el evento
  handleTestEvent(payload: any) {
    this.logger.log(`Received test.event: ${JSON.stringify(payload)}`); // Loguea el evento recibido
  }
}