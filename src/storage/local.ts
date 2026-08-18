import type { Store } from './types'

const PREFIX = 'curriculum:'

/**
 * localStorage 구현체. 공유용 오프라인 단일 HTML에서 쓴다.
 * 기기에 묶이므로 백업은 엑셀 내보내기로 한다.
 *
 * message는 받지만 쓰지 않는다 — localStorage에는 이력 개념이 없다.
 * GitHubStore와 인터페이스를 맞추기 위해 시그니처만 유지한다.
 */
export class LocalStore implements Store {
  async load<T>(path: string): Promise<T | null> {
    const raw = localStorage.getItem(PREFIX + path)
    if (raw === null) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }

  async save<T>(path: string, data: T, _message: string): Promise<void> {
    localStorage.setItem(PREFIX + path, JSON.stringify(data))
  }

  /** 엑셀 전체 백업이 쓴다 */
  async paths(): Promise<string[]> {
    const out: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(PREFIX)) out.push(key.slice(PREFIX.length))
    }
    return out
  }
}
