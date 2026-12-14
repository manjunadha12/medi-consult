import { create } from 'zustand';
import { io } from 'socket.io-client';
import { toast } from 'react-hot-toast';
import api, { BACKEND_URL } from '../utils/api';
import { signOutGoogleUnified } from '../utils/googleAuthClient';
import { ensureGeneralNotificationChannel, showMobileSystemNotification } from '../utils/notifications';

const getInitialUser = () => {
  try {
    const user = localStorage.getItem('user');
    if (!user || user === 'undefined') return null;
    const parsed = JSON.parse(user);
    if (!parsed || parsed.name === 'undefined' || !parsed.name) return null;
    return parsed;
  } catch (err) {
    return null;
  }
};

const getInitialTheme = () => {
  try {
    const theme = localStorage.getItem('theme');
    return theme ? theme : 'dark';
  } catch (err) {
    return 'dark';
  }
};

const getInitialNotifications = () => {
  try {
    const stored = localStorage.getItem('notifications');
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    // Filter out legacy hardcoded placeholder notifications
    return parsed.filter(n => !['1', '2', '3'].includes(String(n.id || '')) || n._id);
  } catch (err) {
    return [];
  }
};

const getInitialSettings = () => {
  try {
    const preference = localStorage.getItem('navigationType') || 'dock';
    const sidebarExpanded = localStorage.getItem('sidebarExpanded') !== 'false';
    const uiDensity = localStorage.getItem('uiDensity') || 'Comfortable';
    const reportEngineMode = localStorage.getItem('reportEngineMode') || 'local';
    return {
      showNavbar: true,
      showNeuralDock: preference === 'dock',
      showSidebar: preference === 'sidebar',
      sidebarExpanded: false, // Default to hidden
      navigationType: preference,
      uiDensity: uiDensity,
      reportEngineMode: reportEngineMode
    };
  } catch (err) {
    return { showNavbar: true, showNeuralDock: true, showSidebar: false, sidebarExpanded: false, navigationType: 'dock', uiDensity: 'Comfortable', reportEngineMode: 'local' };
  }
};

const useStore = create((set, get) => ({
  user: getInitialUser(),
  theme: getInitialTheme(),
  notifications: getInitialNotifications(),
  ...getInitialSettings(),
  incomingCall: null,
  socket: null,

  setIncomingCall: (call) => set({ incomingCall: call }),

  registerUserSockets: () => {
    const { socket, user } = get();
    if (!socket || !user) return;
    const ids = [
      user?.userId,
      user?._id,
      user?.id,
      user?.patientId,
      user?.doctorId,
      user?.adminId,
      user?.email
    ].filter(Boolean).map(id => id.toString());
    const uniqueIds = [...new Set(ids)];
    console.log(`[STORE_SOCKET] Active. Registering nodes:`, uniqueIds);
    uniqueIds.forEach(id => {
      socket.emit('register-user', id);
    });
  },

  initializeGlobalSocket: () => {
    const { socket, user } = get();
    if (socket || !user) {
      if (socket && user) get().registerUserSockets();
      return;
    }

    console.log(`[STORE_SOCKET] Initializing neural link on origin: ${BACKEND_URL || 'Auto'}`);

    // Config for robust web & mobile connection
    const socketOptions = {
      transports: ['polling', 'websocket'], // Start with polling for instant proxy handshake, then upgrade to websocket
      reconnectionAttempts: 20,
      reconnectionDelay: 2000,
      withCredentials: false,
      autoConnect: true,
      timeout: 15000
    };

    const newSocket = io(BACKEND_URL || undefined, socketOptions);

    newSocket.on('connect', () => {
      console.log("[STORE_SOCKET] Neural Link Active:", newSocket.id);
      toast.dismiss('socket-error');
      get().registerUserSockets();
      ensureGeneralNotificationChannel();
      get().fetchNotifications();
      if (user?.role === 'patient') {
        toast.success("Neural Link Synchronized", { id: 'socket-sync' });
      }
    });

    newSocket.on('new-notification', (notif) => {
      if (!notif) return;
      get().prependNotification(notif);
      showMobileSystemNotification(notif);
      toast(notif.title || 'New Notification', {
        id: `notif-${notif._id || Date.now()}`,
        icon: '🔔',
      });
    });

    newSocket.on('connect_error', (err) => {
      console.error("[STORE_SOCKET] Connection Failure:", err.message);

      // Fallback to Dev Node (Port 5001) or local loopback if initial socket target fails
      if (newSocket.io.uri.includes(':5000')) {
        const fallbackURL = newSocket.io.uri.replace(':5000', ':5001').replace('https', 'http');
        console.log(`[STORE_SOCKET] SSL Block detected. Falling back to Dev Node: ${fallbackURL}`);
        newSocket.io.uri = fallbackURL;
        newSocket.connect();
        return;
      }

      // If Vite same-origin proxy failed on localhost or LAN IP, try direct HTTP Dev Node on 5001
      if (typeof window !== 'undefined' && window.location.protocol === 'http:' && newSocket.io.uri.includes(':5173')) {
        const fallbackLocal = `http://${window.location.hostname}:5001`;
        console.log(`[STORE_SOCKET] Vite proxy retry via direct Dev Node: ${fallbackLocal}`);
        newSocket.io.uri = fallbackLocal;
        newSocket.connect();
        return;
      }

      // DIAGNOSTIC TOAST
      toast.error(`Neural Link Sync Error: ${err.message}`, { id: 'socket-error' });

      // If we are on mobile (using IP) and it fails, it's likely a network/IP issue
      if (BACKEND_URL && BACKEND_URL.includes('192.168')) {
          console.warn("[STORE_SOCKET] Mobile Node Sync Error. Ensure phone is on same WiFi as PC and IP matches.");
      }
    });

    newSocket.on('disconnect', (reason) => {
      console.warn("[STORE_SOCKET] Node Disconnected:", reason);
      if (reason !== "io client disconnect") {
        console.log("[STORE_SOCKET] Reconnecting socket after transport close / disconnect...");
        setTimeout(() => {
          if (!newSocket.connected) {
            newSocket.connect();
          }
        }, 1000);
      }
    });

    newSocket.on('call-made', (data) => {
      const currentUser = get().user;
      const myIds = [
        currentUser?.userId,
        currentUser?._id,
        currentUser?.id,
        currentUser?.patientId,
        currentUser?.doctorId,
        currentUser?.adminId
      ].filter(Boolean).map(id => id.toString());

      if (data?.from && myIds.includes(data.from.toString())) {
        console.log("[STORE_SOCKET] Suppressing self-emitted call-made event");
        return;
      }

      console.log("[STORE_SOCKET] Incoming call-made event received:", data);
      set({ incomingCall: { ...data, timestamp: Date.now() } }); // Force new object ref
    });

    newSocket.on('call-declined', () => {
      console.log("[STORE_SOCKET] Call declined signal received");
      set({ incomingCall: null });
    });

    newSocket.on('peer-ended-call', () => {
      console.log("[STORE_SOCKET] Peer ended call signal received");
      set({ incomingCall: null });
    });

    set({ socket: newSocket });
  },

  setSocket: (socket) => set({ socket }),

  setTheme: (theme) => {
    localStorage.setItem('theme', theme);
    set({ theme });
  },

  setNavigationType: (type) => {
    localStorage.setItem('navigationType', type);
    set({
      navigationType: type,
      showNeuralDock: type === 'dock',
      showSidebar: type === 'sidebar'
    });
  },

  setSidebarExpanded: (expanded) => {
    localStorage.setItem('sidebarExpanded', expanded);
    set({ sidebarExpanded: expanded });
  },

  setShowNavbar: (show) => {
    localStorage.setItem('showNavbar', show);
    set({ showNavbar: show });
  },

  setShowNeuralDock: (show) => {
    localStorage.setItem('showNeuralDock', show);
    set({ showNeuralDock: show });
  },

  setReportEngineMode: (mode) => {
    localStorage.setItem('reportEngineMode', mode);
    set({ reportEngineMode: mode });
  },

  setUiDensity: (density) => {
    localStorage.setItem('uiDensity', density);
    set({ uiDensity: density });
  },

  setUser: (user) => {
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
    if (user) {
      ensureGeneralNotificationChannel();
      get().fetchNotifications();
      const { socket } = get();
      if (!socket) {
        get().initializeGlobalSocket();
      } else {
        get().registerUserSockets();
      }
    }
  },

  fetchNotifications: async () => {
    try {
      const token = localStorage.getItem('mediconsult_token');
      if (!token && !get().user) return;
      const { data } = await api.get('/notifications');
      if (Array.isArray(data)) {
        const prevIds = new Set((get().notifications || []).map(n => String(n._id || n.id)));
        localStorage.setItem('notifications', JSON.stringify(data));
        set({ notifications: data });

        // Trigger native Android notification for unread alerts arrived while offline/backgrounded
        const newlyUnread = data.filter(n => !n.isRead && !prevIds.has(String(n._id || n.id))).slice(0, 3);
        newlyUnread.forEach(n => showMobileSystemNotification(n));
      }
    } catch (err) {
      // Silently fail if unauthenticated or offline
    }
  },

  prependNotification: (notif) => {
    set((state) => {
      const notifId = notif._id || notif.id;
      const filtered = state.notifications.filter(n => (n._id || n.id) !== notifId);
      const updated = [notif, ...filtered].slice(0, 100);
      localStorage.setItem('notifications', JSON.stringify(updated));
      return { notifications: updated };
    });
  },

  setNotifications: (notifications) => {
    localStorage.setItem('notifications', JSON.stringify(notifications));
    set({ notifications });
  },

  markNotificationRead: async (id) => {
    set((state) => {
      const updated = state.notifications.map(n =>
        (n._id || n.id) === id ? { ...n, isRead: true } : n
      );
      localStorage.setItem('notifications', JSON.stringify(updated));
      return { notifications: updated };
    });
    if (id && String(id).length >= 12) {
      try { await api.put(`/notifications/${id}/read`); } catch (_) {}
    }
  },

  markAllNotificationsRead: async () => {
    set((state) => {
      const updated = state.notifications.map(n => ({ ...n, isRead: true }));
      localStorage.setItem('notifications', JSON.stringify(updated));
      return { notifications: updated };
    });
    try { await api.put('/notifications/read-all'); } catch (_) {}
  },

  clearNotification: async (id) => {
    set((state) => {
      const updated = state.notifications.filter(n => (n._id || n.id) !== id);
      localStorage.setItem('notifications', JSON.stringify(updated));
      return { notifications: updated };
    });
    if (id && String(id).length >= 12) {
      try { await api.delete(`/notifications/${id}`); } catch (_) {}
    }
  },

  clearAllNotifications: async () => {
    localStorage.setItem('notifications', JSON.stringify([]));
    set({ notifications: [] });
    try { await api.delete('/notifications/clear-all'); } catch (_) {}
  },

  logout: async () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
    }

    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Backend logout attempt
    }

    try {
      await signOutGoogleUnified();
    } catch (err) {
      console.warn("[STORE_LOGOUT] Google/Firebase signout failed:", err);
    }

    localStorage.removeItem('mediconsult_token');
    localStorage.removeItem('user');
    localStorage.removeItem('notifications');
    set({ user: null, socket: null, notifications: [] });
  },
}));

export default useStore;
