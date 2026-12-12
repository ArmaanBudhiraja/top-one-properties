import { io, Socket } from 'socket.io-client';
import { API_BASE_URL } from './client';

export function createMessagingSocket(): Socket {
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  return io(`${origin}/messaging`, {
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });
}

