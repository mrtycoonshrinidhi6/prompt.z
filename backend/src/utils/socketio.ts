/**
 * Socket.IO configuration and event handlers
 */

import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { logger, socketLogger } from './logger';
import { getEnvConfig } from './validateEnv';
import { supabase } from './database';

const env = getEnvConfig();

interface AuthenticatedSocket extends Socket {
  userId?: string;
  user?: any;
}

let socketServer: SocketIOServer | null = null;

export function setupSocketIO(io: SocketIOServer): void {
  socketServer = io;
  // Authentication middleware
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET) as any;
      
      if (!decoded.sub) {
        return next(new Error('Authentication error: Invalid token'));
      }

      // Get user from database
      const { data: user, error } = await supabase
        .from('users')
        .select('id, email, name, avatar_url')
        .eq('id', decoded.sub)
        .single();

      if (error || !user) {
        return next(new Error('Authentication error: User not found'));
      }

      socket.userId = user.id;
      socket.user = user;
      next();
    } catch (error) {
      socketLogger.error('Socket authentication failed', { error });
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    socketLogger.info('User connected', { 
      userId: socket.userId, 
      socketId: socket.id 
    });

    // Join user to their personal room
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }

    // Handle joining workspace rooms
    socket.on('join_workspace', (workspaceId: string) => {
      socket.join(`workspace:${workspaceId}`);
      socketLogger.info('User joined workspace', { 
        userId: socket.userId, 
        workspaceId, 
        socketId: socket.id 
      });
    });

    // Handle leaving workspace rooms
    socket.on('leave_workspace', (workspaceId: string) => {
      socket.leave(`workspace:${workspaceId}`);
      socketLogger.info('User left workspace', { 
        userId: socket.userId, 
        workspaceId, 
        socketId: socket.id 
      });
    });

    // Handle joining project rooms
    socket.on('join_project', (projectId: string) => {
      socket.join(`project:${projectId}`);
      socketLogger.info('User joined project', { 
        userId: socket.userId, 
        projectId, 
        socketId: socket.id 
      });
    });

    // Handle leaving project rooms
    socket.on('leave_project', (projectId: string) => {
      socket.leave(`project:${projectId}`);
      socketLogger.info('User left project', { 
        userId: socket.userId, 
        projectId, 
        socketId: socket.id 
      });
    });

    // Handle real-time collaboration events
    socket.on('code_change', (data: { projectId: string; filePath: string; content: string; cursor: any }) => {
      // Broadcast to other users in the same project
      socket.to(`project:${data.projectId}`).emit('code_change', {
        ...data,
        userId: socket.userId,
        user: socket.user,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('cursor_move', (data: { projectId: string; filePath: string; cursor: any }) => {
      // Broadcast cursor position to other users
      socket.to(`project:${data.projectId}`).emit('cursor_move', {
        ...data,
        userId: socket.userId,
        user: socket.user,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('file_save', (data: { projectId: string; filePath: string; content: string }) => {
      // Broadcast file save to other users
      socket.to(`project:${data.projectId}`).emit('file_save', {
        ...data,
        userId: socket.userId,
        user: socket.user,
        timestamp: new Date().toISOString()
      });
    });

    // Handle chat events
    socket.on('chat_message', (data: { conversationId: string; message: string }) => {
      // Broadcast message to conversation participants
      socket.to(`conversation:${data.conversationId}`).emit('chat_message', {
        ...data,
        userId: socket.userId,
        user: socket.user,
        timestamp: new Date().toISOString()
      });
    });

    // Handle typing indicators
    socket.on('typing_start', (data: { conversationId: string }) => {
      socket.to(`conversation:${data.conversationId}`).emit('user_typing', {
        userId: socket.userId,
        user: socket.user,
        conversationId: data.conversationId
      });
    });

    socket.on('typing_stop', (data: { conversationId: string }) => {
      socket.to(`conversation:${data.conversationId}`).emit('user_stopped_typing', {
        userId: socket.userId,
        conversationId: data.conversationId
      });
    });

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      socketLogger.info('User disconnected', { 
        userId: socket.userId, 
        socketId: socket.id, 
        reason 
      });
    });

    // Handle errors
    socket.on('error', (error) => {
      socketLogger.error('Socket error', { 
        userId: socket.userId, 
        socketId: socket.id, 
        error 
      });
    });
  });

  socketLogger.info('Socket.IO server configured');
}

// Utility functions for emitting events
export function emitToUser(userId: string, event: string, data: any): void {
  if (!socketServer) return;
  socketServer.to(`user:${userId}`).emit(event, data);
}

export function emitToWorkspace(workspaceId: string, event: string, data: any): void {
  if (!socketServer) return;
  socketServer.to(`workspace:${workspaceId}`).emit(event, data);
}

export function emitToProject(projectId: string, event: string, data: any): void {
  if (!socketServer) return;
  socketServer.to(`project:${projectId}`).emit(event, data);
}

export function emitToConversation(conversationId: string, event: string, data: any): void {
  if (!socketServer) return;
  socketServer.to(`conversation:${conversationId}`).emit(event, data);
}
