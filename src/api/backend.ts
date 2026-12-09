const API_BASE_URL = (
  import.meta.env.VITE_BACKEND_API_URL ?? "http://localhost:3317/api"
).replace(/\/+$/, "");

export function backendUrl(path: string): string {
  return `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;
}

type BackendRequestOptions = RequestInit & {
  query?: Record<string, string | number | boolean | undefined>;
};

export async function backendRequest<T>(
  path: string,
  options: BackendRequestOptions = {}
): Promise<T> {
  const normalizedPath = path.replace(/^\/+/, "");
  const url = new URL(backendUrl(normalizedPath));
  const { query, ...requestOptions } = options;

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, { credentials: "include", ...requestOptions });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => undefined) as
      | { message?: string }
      | undefined;
    throw new Error(
      errorBody?.message ?? `Backend API returned ${response.status} for /${normalizedPath}`
    );
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
