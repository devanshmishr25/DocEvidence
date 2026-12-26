import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../lib/auth-context';

export interface LiveNotification {
  id: string;
  title: string;
  status: string;
  timestamp: string;
}

export function useOrgSocket() {
  const { accessToken, activeOrganizationId } = useAuth();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);

  useEffect(() => {
    if (!accessToken || !activeOrganizationId) {
      setConnected(false);
      return;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL ?? window.location.origin;
    const socket: Socket = io(socketUrl, {
      auth: {
        token: accessToken,
        organizationId: activeOrganizationId,
      },
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('job:status', (payload: { jobId: string; status: string; stage: string; updatedAt: string }) => {
      setNotifications((prev) => [
        {
          id: `${payload.jobId}-${Date.now()}`,
          title: payload.stage || `Job ${payload.status}`,
          status: payload.status,
          timestamp: payload.updatedAt || new Date().toISOString(),
        },
        ...prev.slice(0, 14),
      ]);
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['reviews'] });
    });

    socket.on('document:updated', (payload: { documentId: string; status: string }) => {
      setNotifications((prev) => [
        {
          id: `${payload.documentId}-${Date.now()}`,
          title: `Document status updated to ${payload.status}`,
          status: payload.status,
          timestamp: new Date().toISOString(),
        },
        ...prev.slice(0, 14),
      ]);
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
      void queryClient.invalidateQueries({ queryKey: ['reviews'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    });

    return () => {
      socket.disconnect();
    };
  }, [accessToken, activeOrganizationId, queryClient]);

  const clearNotifications = () => setNotifications([]);

  return { connected, notifications, clearNotifications };
}
