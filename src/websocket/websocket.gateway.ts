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
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class WebsocketGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(WebsocketGateway.name);

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token || client.handshake.headers?.authorization?.split(' ')[1];
      if (!token) {
        this.logger.warn(`Client disconnected: No token provided.`);
        client.disconnect();
        return;
      }
      
      const payload = this.jwtService.verify(token);
      client.data.user = payload;
      this.logger.log(`Client connected: ${payload.sub} (socket id: ${client.id})`);
      
      // Join user room
      client.join(`user_${payload.sub}`);
    } catch (err) {
      this.logger.warn(`Client disconnected: Invalid token. Error: ${err.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join_resume')
  handleJoinResume(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { resumeId: string },
  ) {
    if (data?.resumeId) {
      client.join(`resume_${data.resumeId}`);
      this.logger.log(`Client ${client.id} joined resume_${data.resumeId}`);
      return { status: 'success', room: `resume_${data.resumeId}` };
    }
    return { status: 'error', message: 'No resumeId provided' };
  }

  @SubscribeMessage('leave_resume')
  handleLeaveResume(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { resumeId: string },
  ) {
    if (data?.resumeId) {
      client.leave(`resume_${data.resumeId}`);
      this.logger.log(`Client ${client.id} left resume_${data.resumeId}`);
      return { status: 'success' };
    }
    return { status: 'error', message: 'No resumeId provided' };
  }

  sendToUser(userId: string, event: string, data: any) {
    this.server.to(`user_${userId}`).emit(event, data);
  }

  sendToResume(resumeId: string, event: string, data: any) {
    this.server.to(`resume_${resumeId}`).emit(event, data);
  }
}
