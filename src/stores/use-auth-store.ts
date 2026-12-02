import { create } from 'zustand';
import {
  apiClient,
  getStoredToken,
  setStoredToken,
  type AuthUser,
  type UserRole,
} from '@/lib/api-client';

const ROLE_WEIGHT: Record<UserRole, number> = {
  viewer: 1,
  analyst: 2,
  admin: 3,
};

interface AuthState {
  readonly user: AuthUser | null;
  readonly token: string | null;
  readonly isHydrating: boolean;
  readonly authModalOpen: boolean;
  readonly authModalReason: string | null;
  readonly permissionNotice: string | null;

  readonly hydrate: () => Promise<void>;
  readonly login: (email: string, password: string) => Promise<void>;
  readonly logout: () => Promise<void>;
  readonly openAuthModal: (reason?: string) => void;
  readonly closeAuthModal: () => void;
  readonly clearPermissionNotice: () => void;
  readonly requirePermission: (minRole: 'analyst' | 'admin', actionLabel: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: getStoredToken(),
  isHydrating: false,
  authModalOpen: false,
  authModalReason: null,
  permissionNotice: null,

  hydrate: async () => {
    set({ isHydrating: true });
    const user = await apiClient.getMe();
    if (!user) {
      setStoredToken(null);
      set({ user: null, token: null, isHydrating: false });
      return;
    }
    set({ user, isHydrating: false });
  },

  login: async (email: string, password: string) => {
    const { token, user } = await apiClient.login(email, password);
    setStoredToken(token);
    set({
      user,
      token,
      authModalOpen: false,
      authModalReason: null,
      permissionNotice: null,
    });
  },

  logout: async () => {
    await apiClient.logout();
    setStoredToken(null);
    set({ user: null, token: null, permissionNotice: null });
  },

  openAuthModal: (reason) =>
    set({
      authModalOpen: true,
      authModalReason: reason ?? null,
    }),

  closeAuthModal: () =>
    set({
      authModalOpen: false,
      authModalReason: null,
    }),

  clearPermissionNotice: () => set({ permissionNotice: null }),

  requirePermission: (minRole, actionLabel) => {
    const { user } = get();
    if (!user) {
      set({
        authModalOpen: true,
        authModalReason: `Sign in with "${minRole === 'admin' ? 'SOC Admin' : 'Tier 2 Analyst or Admin'}" privileges to ${actionLabel}.`,
      });
      return false;
    }
    if (ROLE_WEIGHT[user.role] < ROLE_WEIGHT[minRole]) {
      set({
        permissionNotice: `Access Denied (403): "${actionLabel}" requires ${minRole.toUpperCase()} role. You are signed in as ${user.role.toUpperCase()}.`,
      });
      return false;
    }
    return true;
  },
}));
