let csrfToken: string | null = null;

export type CurrentUser = {
  id: string; name: string; email: string; roles: string[]; permissions: string[];
};
export type RoleData = { id: string; name: string; description: string; permissions: string[] };
export type PermissionItem = {
  code: string; name: string; action: string; screen: string;
  screenName: string; module: string; moduleName: string;
};
export type RoleResponse = { roles: RoleData[]; catalog: PermissionItem[] };

async function ensureCsrf(): Promise<void> {
  if (csrfToken) return;
  const response = await fetch('/api/security/csrf', { credentials: 'include' });
  if (!response.ok) throw new Error('Unable to initialize request security token.');
  const result = await response.json() as { requestToken: string };
  csrfToken = result.requestToken;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    await ensureCsrf();
    headers.set('X-CSRF-TOKEN', csrfToken!);
  }

  const response = await fetch(path, { ...init, method, headers, credentials: 'include' });
  if (response.status === 401) throw new Error('Your session has expired. Please sign in again.');
  if (response.status === 403) throw new Error('Your account does not have permission for this action.');
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({})) as { title?: string; error?: string; detail?: string };
  if (!response.ok) throw new Error(payload.detail ?? payload.error ?? payload.title ?? 'Request failed.');
  return payload as T;
}

export async function refreshCsrf(): Promise<void> {
  csrfToken = null;
  await ensureCsrf();
}
export async function login(email: string, password: string): Promise<void> {
  await refreshCsrf();
  await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
}
export async function logout(): Promise<void> {
  await api('/api/auth/logout', { method: 'POST' });
  csrfToken = null;
}