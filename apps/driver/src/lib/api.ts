const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '') || '/api/v1';

export async function fetchJson<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const sessionToken = typeof window === 'undefined' ? null : window.localStorage.getItem('portex_driver_access_token');
  const isPublicAuth =
    endpoint === '/auth/google/driver' ||
    endpoint === '/auth/driver/login' ||
    endpoint === '/drivers/register';
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(sessionToken && !isPublicAuth ? { Authorization: `Bearer ${sessionToken}` } : {}),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message || `Request failed with status ${res.status}`);
  }

  return res.json();
}
