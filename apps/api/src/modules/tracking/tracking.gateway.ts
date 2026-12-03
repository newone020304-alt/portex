import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

export interface DriverLocationPayload {
  driverId: string;
  bookingId?: string;
  latitude: number;
  longitude: number;
  heading?: number;
  speed?: number;
  recordedAt?: string;
}

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/events',
})
export class TrackingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(TrackingGateway.name);

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join:booking')
  handleJoinBooking(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { bookingId: string },
  ) {
    const room = `booking:${data.bookingId}`;
    client.join(room);
    this.logger.log(`Socket ${client.id} joined room ${room}`);
    return { success: true, room };
  }

  @SubscribeMessage('join:driver')
  handleJoinDriver(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { driverId: string },
  ) {
    const room = `driver:${data.driverId}`;
    client.join(room);
    client.join('drivers');
    this.logger.log(`Driver socket ${client.id} registered for notifications in room ${room} and drivers pool`);
    return { success: true, room };
  }

  @SubscribeMessage('join:admin')
  handleJoinAdmin(@ConnectedSocket() client: Socket) {
    client.join('admin');
    this.logger.log(`Socket ${client.id} joined admin monitor room`);
    return { success: true, room: 'admin' };
  }

  @SubscribeMessage('driver:location:update')
  handleDriverLocation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: DriverLocationPayload,
  ) {
    const timestamp = payload.recordedAt || new Date().toISOString();
    const eventData = {
      ...payload,
      recordedAt: timestamp,
    };

    if (payload.bookingId) {
      this.server.to(`booking:${payload.bookingId}`).emit('driver.location', eventData);
    }

    this.server.to('admin').emit('driver.location', eventData);

    return { received: true, timestamp };
  }

  /**
   * Broadcast methods used by services
   */
  emitToBooking(bookingId: string, event: string, data: any) {
    if (this.server) {
      this.server.to(`booking:${bookingId}`).emit(event, data);
      this.server.to('admin').emit(event, { bookingId, ...data });
    }
  }

  emitToDriver(driverId: string, event: string, data: any) {
    if (this.server) {
      this.server.to(`driver:${driverId}`).emit(event, data);
      this.server.to('drivers').emit(event, data);
    }
  }

  emitToAllDrivers(event: string, data: any) {
    if (this.server) {
      this.server.to('drivers').emit(event, data);
      this.server.to('admin').emit(event, data);
    }
  }

  emitToAdmin(event: string, data: any) {
    if (this.server) {
      this.server.to('admin').emit(event, data);
    }
  }
}

