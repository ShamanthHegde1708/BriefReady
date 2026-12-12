export class ApiError extends Error {
  status: number;
  data?: Record<string, unknown>;
  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      if (!response.ok) {
        throw new ApiError('The server could not be reached right now. Please try again.', response.status);
      }
      throw new ApiError('The server returned an unexpected response.', response.status);
    }
  }

  if (!response.ok) {
    const fallbackError =
      response.status >= 500
        ? 'Could not reach the BriefReady server right now. Make sure the backend is running and try again.'
        : 'That request could not be completed.';
    throw new ApiError(
      typeof data.error === 'string' && data.error.trim() ? data.error : fallbackError,
      response.status,
      data,
    );
  }
  return data as T;
}
