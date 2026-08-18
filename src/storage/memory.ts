import type { Store } from './types'

/**
 * 테스트와 오프라인 개발용 구현체.
 * JSON 문자열로 담아 두어 실제 저장소와 같은 직렬화 경계를 갖는다.
 */
export class MemoryStore implements Store {
  private files = new Map<string, string>()
  readonly history: { path: string; message: string }[] = []

  async load<T>(path: string): Promise<T | null> {
    const raw = this.files.get(path)
    if (raw === undefined) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }

  async save<T>(path: string, data: T, message: string): Promise<void> {
    this.files.set(path, JSON.stringify(data))
    this.history.push({ path, message })
  }
}
