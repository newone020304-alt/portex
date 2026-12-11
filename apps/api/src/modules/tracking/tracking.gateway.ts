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
import { createHmac, timingSafeEqual } from 'crypto';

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

  private driverClaims(client: Socket) {
    const token = String(client.handshake.auth?.token || '');
    const parts = token.split('.');
    const secret = process.env.JWT_SECRET;
    if (!secret || parts.length !== 3) return null;
    const input = `${parts[0]}.${parts[1]}`;
    const expected = createHmac('sha256', secret).update(input).digest();
    const supplied = Buffer.from(parts[2], 'base64url');
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    try {
      const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
      return claims.role === 'DRIVER' && claims.exp > Date.now() / 1000 ? claims : null;
    } catch {
      return null;
    }
  }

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
    const claims = this.driverClaims(client);
    if (!claims || claims.driverId !== data?.driverId) {
      client.emit('driver.auth.error', { message: 'A valid driver session is required.' });
      client.disconnect(true);
      return { success: false };
    }
    const room = `driver:${data.driverId}`;
    client.join(room);
    this.logger.log(`Driver socket ${client.id} registered for notifications in room ${room}`);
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
    const claims = this.driverClaims(client);
    if (!claims || claims.driverId !== payload?.driverId) {
      client.emit('driver.auth.error', { message: 'A valid driver session is required.' });
      return { received: false };
    }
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

