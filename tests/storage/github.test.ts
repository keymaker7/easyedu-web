import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GitHubStore } from '@/storage/github'
import { encodeContent } from '@/storage/base64'

const CONFIG = { owner: 'me', repo: 'curriculum-data', token: 'ghp_test' }

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

describe('GitHubStore.load', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('파일 내용을 파싱해 돌려준다', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        content: encodeContent(JSON.stringify({ schoolName: '별빛초등학교' })),
        sha: 'abc123',
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const store = new GitHubStore(CONFIG)
    expect(await store.load('2026/setting.json')).toEqual({
      schoolName: '별빛초등학교',
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(
      'https://api.github.com/repos/me/curriculum-data/contents/2026/setting.json',
    )
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer ghp_test')
  })

  it('404면 null이다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 404)))
    const store = new GitHubStore(CONFIG)
    expect(await store.load('2026/missing.json')).toBeNull()
  })

  it('내용이 JSON이 아니면 null이다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ content: encodeContent('not json'), sha: 'x' }),
      ),
    )
    const store = new GitHubStore(CONFIG)
    expect(await store.load('2026/broken.json')).toBeNull()
  })

  it('401이면 토큰 오류를 던진다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 401)))
    const store = new GitHubStore(CONFIG)
    await expect(store.load('2026/setting.json')).rejects.toThrow('토큰')
  })
})

describe('GitHubStore.save', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('새 파일은 sha 없이 올린다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 404)) // load: 없음
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'new' } })) // put
    vi.stubGlobal('fetch', fetchMock)

    const store = new GitHubStore(CONFIG)
    await store.save('2026/setting.json', { grade: 6 }, '설정 저장')

    const [, init] = fetchMock.mock.calls[1]
    const body = JSON.parse(init.body as string)
    expect(init.method).toBe('PUT')
    expect(body.message).toBe('설정 저장')
    expect(body.sha).toBeUndefined()
    expect(JSON.parse(atob(body.content))).toEqual({ grade: 6 })
  })

  it('기존 파일은 sha를 함께 올린다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ content: encodeContent('{"grade":5}'), sha: 'old-sha' }),
      )
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'new-sha' } }))
    vi.stubGlobal('fetch', fetchMock)

    const store = new GitHubStore(CONFIG)
    await store.load('2026/setting.json')
    await store.save('2026/setting.json', { grade: 6 }, '학년 변경')

    const body = JSON.parse(fetchMock.mock.calls[1][1].body as string)
    expect(body.sha).toBe('old-sha')
  })

  it('저장 후 sha를 갱신해 연속 저장이 된다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 404))
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'sha-1' } }))
      .mockResolvedValueOnce(jsonResponse({ content: { sha: 'sha-2' } }))
    vi.stubGlobal('fetch', fetchMock)

    const store = new GitHubStore(CONFIG)
    await store.save('a.json', { v: 1 }, '첫 저장')
    await store.save('a.json', { v: 2 }, '두 번째 저장')

    const body = JSON.parse(fetchMock.mock.calls[2][1].body as string)
    expect(body.sha).toBe('sha-1')
  })

  it('실패하면 던진다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 404))
      .mockResolvedValueOnce(jsonResponse({ message: 'Bad credentials' }, 403))
    vi.stubGlobal('fetch', fetchMock)

    const store = new GitHubStore(CONFIG)
    await expect(store.save('a.json', { v: 1 }, '저장')).rejects.toThrow()
  })
})
