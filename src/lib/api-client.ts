export type UserRole = 'viewer' | 'analyst' | 'admin';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly role: UserRole;
  readonly title: string;
}

export interface ApiHealthResponse {
  status: string;
  service: string;
  version: string;
  database: string;
  auth?: string;
  timestamp: string;
}

export interface AuditLogEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly actor_email: string;
  readonly actor_role: string;
  readonly action: string;
  readonly resource: string;
  readonly status: 'ALLOWED' | 'DENIED';
  readonly details: string;
}

const TOKEN_STORAGE_KEY = 'signalops_auth_token';

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function authHeaders(withJson = false): HeadersInit {
  const headers: Record<string, string> = {};
  if (withJson) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export const apiClient = {
  async checkHealth(): Promise<ApiHealthResponse | null> {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return null;
      return (await res.json()) as ApiHealthResponse;
    } catch {
      return null;
    }
  },

  async login(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as { success?: boolean; token?: string; user?: AuthUser; error?: string };
    if (!res.ok || !data.token || !data.user) {
      throw new Error(data.error ?? 'Authentication failed');
    }
    return { token: data.token, user: data.user };
  },

  async logout(): Promise<void> {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      });
    } catch {
      // Ignore network failures on logout
    }
  },

  async getMe(): Promise<AuthUser | null> {
    try {
      const res = await fetch('/api/auth/me', {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { authenticated?: boolean; user?: AuthUser | null };
      return data.authenticated && data.user ? data.user : null;
    } catch {
      return null;
    }
  },

  async getAuditLogs(limit = 50): Promise<AuditLogEntry[]> {
    const res = await fetch(`/api/auth/audit?limit=${encodeURIComponent(String(limit))}`, {
      headers: authHeaders(),
      credentials: 'include',
    });
    if (!res.ok) throw new Error('Failed to fetch audit logs');
    const data = (await res.json()) as { data?: AuditLogEntry[] };
    return data.data ?? [];
  },

  async getAlerts(params?: { severity?: string; status?: string; search?: string }) {
    const searchParams = new URLSearchParams();
    if (params?.severity) searchParams.set('severity', params.severity);
    if (params?.status) searchParams.set('status', params.status);
    if (params?.search) searchParams.set('search', params.search);

    const res = await fetch(`/api/alerts?${searchParams.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch alerts');
    return res.json();
  },

  async updateAlertStatus(id: string, status: string) {
    const res = await fetch(`/api/alerts/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ status: status.toUpperCase() }),
    });
    if (!res.ok) throw new Error('Failed to update alert status');
    return res.json();
  },

  async getIncidents() {
    const res = await fetch('/api/incidents');
    if (!res.ok) throw new Error('Failed to fetch incidents');
    return res.json();
  },

  async updateIncidentStatus(id: string, status: string) {
    const res = await fetch(`/api/incidents/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ status: status.toUpperCase() }),
    });
    if (!res.ok) throw new Error('Failed to advance incident lifecycle');
    return res.json();
  },

  async addIncidentNote(incidentId: string, author: string, text: string) {
    const res = await fetch(`/api/incidents/${encodeURIComponent(incidentId)}/notes`, {
      method: 'POST',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ author, text }),
    });
    if (!res.ok) throw new Error('Failed to add incident note');
    return res.json();
  },

  async toggleAssetIsolation(incidentId: string, hostname: string) {
    const res = await fetch(
      `/api/incidents/${encodeURIComponent(incidentId)}/assets/${encodeURIComponent(hostname)}/isolate`,
      {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
      },
    );
    if (!res.ok) throw new Error('Failed to toggle asset isolation');
    return res.json();
  },

  async getEndpoints() {
    const res = await fetch('/api/endpoints');
    if (!res.ok) throw new Error('Failed to fetch endpoints');
    return res.json();
  },

  async updateEndpointStatus(id: string, status: string) {
    const res = await fetch(`/api/endpoints/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Failed to update endpoint status');
    return res.json();
  },

  async toggleRule(id: string, enabled: boolean) {
    const res = await fetch(`/api/rules/${encodeURIComponent(id)}/toggle`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ enabled }),
    });
    if (!res.ok) throw new Error('Failed to toggle detection rule');
    return res.json();
  },

  async getEvents() {
    const res = await fetch('/api/events');
    if (!res.ok) throw new Error('Failed to fetch SIEM events');
    return res.json();
  },

  async getKpi() {
    const res = await fetch('/api/kpi');
    if (!res.ok) throw new Error('Failed to fetch KPI metrics');
    return res.json();
  },
};
