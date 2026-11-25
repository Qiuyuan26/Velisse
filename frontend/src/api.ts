type ApiError = { message?: string };

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const data = (await response.json()) as T & ApiError;
  if (!response.ok) {
    throw new Error(data.message || "The request could not be completed.");
  }
  return data;
}
