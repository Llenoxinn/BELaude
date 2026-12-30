import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { safeParseImport } from './security'
import { buildSemesters, clearState, initialState, saveState, STORAGE_KEY, type AppState } from './state'

interface StoreValue {
  state: AppState
  update: (fn: (s: AppState) => AppState) => void
  replace: (s: AppState) => void
  reset: () => void
  /** Increments after each successful autosave, for the "Saved on this device" note. */
  savedTick: number
  storageOk: boolean
  /** Non-null when localStorage had unreadable data; autosave pauses until the user clears or replaces it. */
  corruptRaw: string | null
  clearCorrupt: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

function readInitial(): { state: AppState; corruptRaw: string | null; storageOk: boolean } {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return { state: initialState, corruptRaw: null, storageOk: false }
  }
  if (!raw) return { state: initialState, corruptRaw: null, storageOk: true }
  try {
    const parsed = safeParseImport(raw)
    const state = parsed.semesters.some((s) => s.unitsAuto || s.plannedAuto) ? { ...parsed, semesters: buildSemesters(parsed) } : parsed
    return { state, corruptRaw: null, storageOk: true }
  } catch {
    return { state: initialState, corruptRaw: raw, storageOk: true }
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const initial = useRef<ReturnType<typeof readInitial> | null>(null)
  if (!initial.current) initial.current = readInitial()

  const [state, setState] = useState<AppState>(initial.current.state)
  const [corruptRaw, setCorruptRaw] = useState<string | null>(initial.current.corruptRaw)
  const [savedTick, setSavedTick] = useState(0)
  const [storageOk, setStorageOk] = useState(initial.current.storageOk)
  const first = useRef(true)

  // Autosave to this device only, debounced so typing doesn’t write on every key.
  // Pauses if unreadable data was found so we never silently destroy it.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (corruptRaw !== null) return
    const t = setTimeout(() => {
      const ok = saveState(state)
      setStorageOk(ok)
      if (ok) setSavedTick((n) => n + 1)
    }, 500)
    return () => clearTimeout(t)
  }, [state, corruptRaw])

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), [])
  const replace = useCallback((s: AppState) => {
    setCorruptRaw(null)
    setState(s)
  }, [])
  const reset = useCallback(() => {
    clearState()
    setCorruptRaw(null)
    setState(initialState)
  }, [])
  const clearCorrupt = useCallback(() => {
    clearState()
    setCorruptRaw(null)
    setState(initialState)
  }, [])

  return (
    <StoreContext.Provider value={{ state, update, replace, reset, savedTick, storageOk, corruptRaw, clearCorrupt }}>
      {children}
    </StoreContext.Provider>
  )
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore must be used inside StoreProvider')
  return value
}
