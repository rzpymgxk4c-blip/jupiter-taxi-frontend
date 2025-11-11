import { io, Socket } from 'socket.io-client';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

let socket: Socket | null = null;

export const initSocket = (userId: string) => {
  if (socket?.connected) {
    return socket;
  }

  socket = io(BACKEND_URL, {
    transports: ['websocket'],
    query: { userId },
  });

  socket.on('connect', () => {
    console.log('Socket connected');
  });

  socket.on('disconnect', () => {
    console.log('Socket disconnected');
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};