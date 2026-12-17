import { useSyncExternalStore } from 'react'

/**
 * Names you give to wallet addresses ("Ammi", "Bhai"). They live only in this browser, are never sent
 * anywhere, and are shown wherever the address appears.
 */
const KEY = 'amanah:names:v1'
type Book = Record<string, string>

let cache: Book | null = null
const listeners = new Set<() => void>()

function read(): Book {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    cache = raw ? (JSON.parse(raw) as Book) : {}
  } catch {
    cache = {}
  }
  return cache
}

function write(next: Book) {
  cache = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage can be blocked; the name then lasts for this visit only */ }
  listeners.forEach(l => l())
}

export function setName(address: string, name: string) {
  const next = { ...read() }
  const key = address.toLowerCase()
  const value = name.trim().slice(0, 40)
  if (value) next[key] = value
  else delete next[key]
  write(next)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; listener() } }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage) }
}

const EMPTY: Book = {}

/** All saved names, keyed by lowercase address. Re-renders when one changes. */
export function useNames(): Book {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}
