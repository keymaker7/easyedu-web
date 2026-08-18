import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { GitHubStore, type GitHubConfig } from './github'
import { LocalStore } from './local'
import type { Store } from './types'

const CONFIG_KEY = 'curriculum.github'
const MODE_KEY = 'curriculum.mode'

export type StoreMode = 'github' | 'local'

function readConfig(): GitHubConfig | null {
  const raw = localStorage.getItem(CONFIG_KEY)
  if (!raw) return null
  try {
    const c = JSON.parse(raw) as GitHubConfig
    return c.owner && c.repo && c.token ? c : null
  } catch {
    return null
  }
}

function readMode(): StoreMode | null {
  const v = localStorage.getItem(MODE_KEY)
  return v === 'github' || v === 'local' ? v : null
}

interface Ctx {
  store: Store | null
  mode: StoreMode | null
  config: GitHubConfig | null
  connectGitHub: (config: GitHubConfig) => void
  useLocal: () => void
  disconnect: () => void
}

const StoreCtx = createContext<Ctx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<GitHubConfig | null>(readConfig)
  const [mode, setMode] = useState<StoreMode | null>(readMode)

  const value = useMemo<Ctx>(() => {
    let store: Store | null = null
    if (mode === 'local') store = new LocalStore()
    else if (mode === 'github' && config) store = new GitHubStore(config)

    return {
      mode,
      config,
      store,
      connectGitHub: (c) => {
        localStorage.setItem(CONFIG_KEY, JSON.stringify(c))
        localStorage.setItem(MODE_KEY, 'github')
        setConfig(c)
        setMode('github')
      },
      useLocal: () => {
        localStorage.setItem(MODE_KEY, 'local')
        setMode('local')
      },
      disconnect: () => {
        localStorage.removeItem(CONFIG_KEY)
        localStorage.removeItem(MODE_KEY)
        setConfig(null)
        setMode(null)
      },
    }
  }, [config, mode])

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

export function useStoreCtx(): Ctx {
  const ctx = useContext(StoreCtx)
  if (!ctx) throw new Error('StoreProvider 안에서만 쓸 수 있습니다')
  return ctx
}

/** 연결이 끝난 화면에서 쓴다. 미연결이면 던진다. */
export function useStore(): Store {
  const { store } = useStoreCtx()
  if (!store) throw new Error('저장소에 연결되지 않았습니다')
  return store
}
