import { encodeContent, decodeContent } from './base64'
import type { Store } from './types'

export interface GitHubConfig {
  owner: string
  repo: string
  token: string
}

const API = 'https://api.github.com'

/**
 * GitHub 비공개 저장소의 JSON 파일을 읽고 쓴다.
 * 저장할 때마다 커밋이 남으므로 되돌리기가 공짜로 딸려온다.
 */
export class GitHubStore implements Store {
  /** 경로별 최신 blob sha. 갱신 저장에 필요하다 */
  private shas = new Map<string, string>()
  private config: GitHubConfig

  constructor(config: GitHubConfig) {
    this.config = config
  }

  private url(path: string): string {
    const { owner, repo } = this.config
    // 슬래시는 살려야 한다. %2F로 인코딩하면 GitHub이 경로로 해석하지 못한다
    const encoded = path.split('/').map(encodeURIComponent).join('/')
    return `${API}/repos/${owner}/${repo}/contents/${encoded}`
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.config.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    }
  }

  async load<T>(path: string): Promise<T | null> {
    const res = await fetch(this.url(path), { headers: this.headers() })

    if (res.status === 404) return null
    if (res.status === 401) {
      throw new Error('GitHub 토큰이 올바르지 않습니다. 다시 연결하세요.')
    }
    if (!res.ok) {
      throw new Error(`저장소를 읽지 못했습니다 (HTTP ${res.status})`)
    }

    const body = (await res.json()) as { content: string; sha: string }
    this.shas.set(path, body.sha)

    try {
      return JSON.parse(decodeContent(body.content)) as T
    } catch {
      return null
    }
  }

  async save<T>(path: string, data: T, message: string): Promise<void> {
    // 갱신하려면 현재 sha가 있어야 한다. 없으면 한 번 읽어서 채운다.
    if (!this.shas.has(path)) await this.load(path)

    const res = await fetch(this.url(path), {
      method: 'PUT',
      headers: { ...this.headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        content: encodeContent(JSON.stringify(data, null, 2)),
        sha: this.shas.get(path),
      }),
    })

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string }
      throw new Error(
        `저장하지 못했습니다 (HTTP ${res.status}) ${body.message ?? ''}`.trim(),
      )
    }

    const body = (await res.json()) as { content: { sha: string } }
    this.shas.set(path, body.content.sha)
  }
}
