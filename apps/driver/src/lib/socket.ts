import { io, Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    const defaultWsUrl =
      window.location.hostname === 'localhost'
        ? 'http://localhost:4000/events'
        : `${window.location.origin}/events`;
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL?.trim() || defaultWsUrl;
    socketInstance = io(wsUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketInstance.on('connect', () => {
      console.log('⚡ [Driver Portal] Connected to PORTEX Real-Time Gateway:', socketInstance?.id);
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('⚡ [Driver Portal] Disconnected from PORTEX Real-Time Gateway:', reason);
    });
  }

  return socketInstance;
}
