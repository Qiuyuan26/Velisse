type ApiError = { message?: string };

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const token = window.localStorage.getItem("vellise-token");
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = (await response.json()) as T & ApiError;
  if (!response.ok) {
    throw new Error(data.message || "The request could not be completed.");
  }
  return data;
}
