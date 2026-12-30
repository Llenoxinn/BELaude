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
  const unsaved = useRef<(() => void) | null>(null)
  const fromOtherTab = useRef<AppState | null>(null)
  const latest = useRef(state)
  latest.current = state

  // Autosave to this device only, debounced so typing doesn’t write on every key.
  // Pauses if unreadable data was found so we never silently destroy it.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (corruptRaw !== null) return
    // This state just came from another tab's save, so there is nothing new to write.
    if (fromOtherTab.current === state) return
    const save = () => {
      unsaved.current = null
      const ok = saveState(state)
      setStorageOk(ok)
      if (ok) setSavedTick((n) => n + 1)
    }
    unsaved.current = save
    const t = setTimeout(save, 500)
    return () => {
      clearTimeout(t)
      unsaved.current = null
    }
  }, [state, corruptRaw])

  // Leaving or hiding the page saves right away, so the last edit isn't lost to the delay above.
  // Another tab saving newer data replaces ours, so an old tab can't write over it.
  useEffect(() => {
    const flush = () => unsaved.current?.()
    const onHide = () => document.visibilityState === 'hidden' && flush()
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return
      let next = initialState
      try {
        if (e.newValue) next = safeParseImport(e.newValue)
      } catch {
        return
      }
      setCorruptRaw(null)
      // Each tab keeps its own step.
      const adopted = { ...next, step: e.newValue ? latest.current.step : 0 }
      fromOtherTab.current = adopted
      setState(adopted)
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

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
