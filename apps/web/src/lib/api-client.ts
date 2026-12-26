const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

type TokenGetter = () => string | null;
type OrgGetter = () => string | null;
type RefreshHandler = () => Promise<string | null>;

let getToken: TokenGetter = () => null;
let getOrgId: OrgGetter = () => null;
let onRefresh: RefreshHandler = async () => null;

export function configureApiClient(handlers: {
  getToken: TokenGetter;
  getOrgId: OrgGetter;
  onRefresh: RefreshHandler;
}) {
  getToken = handlers.getToken;
  getOrgId = handlers.getOrgId;
  onRefresh = handlers.onRefresh;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; _retried?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type') && options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (!options.skipAuth) {
    const token = getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const orgId = getOrgId();
    if (orgId && !headers.has('X-Organization-Id')) {
      headers.set('X-Organization-Id', orgId);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && !options.skipAuth && !options._retried) {
    const newToken = await onRefresh();
    if (newToken) {
      return apiFetch<T>(path, { ...options, _retried: true });
    }
  }

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as {
      error?: { code?: string; message?: string; details?: unknown };
    };
    throw new ApiClientError(
      errBody.error?.message ?? `Request failed with status ${res.status}`,
      res.status,
      errBody.error?.code ?? 'API_ERROR',
      errBody.error?.details,
    );
  }

  return (await res.json()) as T;
}

export async function apiFetchBlob(
  path: string,
  _retried = false,
): Promise<{ blob: Blob; contentType: string }> {
  const headers = new Headers();
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const orgId = getOrgId();
  if (orgId) headers.set('X-Organization-Id', orgId);

  const res = await fetch(`${API_BASE}${path}`, {
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && !_retried) {
    const newToken = await onRefresh();
    if (newToken) {
      return apiFetchBlob(path, true);
    }
  }

  if (!res.ok) {
    throw new ApiClientError('Failed to fetch document file', res.status, 'FILE_FETCH_ERROR');
  }

  return {
    blob: await res.blob(),
    contentType: res.headers.get('Content-Type') ?? 'application/octet-stream',
  };
}
