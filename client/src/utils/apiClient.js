// client/src/utils/apiClient.js
import { resolveApiBaseUrl } from "../contactApi";

export function getApiBaseUrl() {
  return resolveApiBaseUrl(import.meta.env.VITE_API_URL, import.meta.env.DEV);
}

export async function apiFetch(path, options = {}) {
  const baseUrl = getApiBaseUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${baseUrl}${cleanPath}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  return response;
}

