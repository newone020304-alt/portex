import { io, Socket } from 'socket.io-client';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  const token = window.localStorage.getItem('portex_driver_access_token');
  if (!socketInstance) {
    const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '');
    const apiOrigin = configuredApiUrl?.replace(/\/api\/v1$/i, '');
    const defaultWsUrl = apiOrigin && /^https?:\/\//i.test(apiOrigin)
      ? `${apiOrigin}/events`
      : window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:4000/events'
        : `${window.location.origin}/events`;
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL?.trim() || defaultWsUrl;
    socketInstance = io(wsUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      auth: { token },
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketInstance.on('connect', () => {
      console.log('⚡ [Driver Portal] Connected to PORTEX Real-Time Gateway:', socketInstance?.id);
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('⚡ [Driver Portal] Disconnected from PORTEX Real-Time Gateway:', reason);
    });
  } else if ((socketInstance.auth as { token?: string }).token !== token) {
    socketInstance.auth = { token };
    socketInstance.disconnect();
    socketInstance.connect();
  }

  return socketInstance;
}
