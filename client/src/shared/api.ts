export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'

export async function fetchJson<T>(path: string, init?: RequestInit & { signal?: AbortSignal }) {
  const res = await fetch(`${API_BASE_URL}${path}`, { ...init })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as T
}