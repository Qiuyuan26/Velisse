const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE_URL}/api${path.startsWith("/") ? path : `/${path}`}`;
}

export function assetUrl(path: string): string {
  if (!path || /^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith("data:")) return path;
  const assetPath = path.startsWith("/") ? path : `/${path}`;
  return assetPath.startsWith("/uploads/") ? `${API_BASE_URL}${assetPath}` : assetPath;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const token = window.localStorage.getItem("vellise-token");
  const responsePromise = fetch(apiUrl(path), {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const response = await responsePromise.catch(() => {
    throw new Error("Could not reach the Vellise API. Make sure the backend is running and try again.");
  });

  const body = await response.text();
  let data: unknown;
  if (body) {
    try {
      data = JSON.parse(body) as unknown;
    } catch {
      if (!response.ok && response.status >= 500) {
        throw new Error("The Vellise API is unavailable. Start the backend server and try again.");
      }
      throw new Error("The server returned an invalid response. Please try again.");
    }
  }

  if (!response.ok) {
    const apiMessage =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : null;
    throw new Error(
      apiMessage ??
        (response.status >= 500
          ? "The Vellise API is unavailable. Start the backend server and try again."
          : `The request could not be completed (HTTP ${response.status}).`),
    );
  }
  return data as T;
}
