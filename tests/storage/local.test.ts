import { describe, it, expect, beforeEach } from 'vitest'
import { LocalStore } from '@/storage/local'

/** vitest 환경이 node라 localStorage가 없다. 최소 구현으로 대체한다 */
function stubLocalStorage() {
  const map = new Map<string, string>()
  globalThis.localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() { return map.size },
  } as Storage
}

describe('LocalStore', () => {
  beforeEach(stubLocalStorage)

  it('없는 경로는 null이다', async () => {
    expect(await new LocalStore().load('2026/setting.json')).toBeNull()
  })

  it('저장한 것을 되읽는다', async () => {
    const store = new LocalStore()
    await store.save('2026/setting.json', { grade: 6 }, '설정 저장')
    expect(await store.load('2026/setting.json')).toEqual({ grade: 6 })
  })

  it('같은 경로에 다시 저장하면 덮어쓴다', async () => {
    const store = new LocalStore()
    await store.save('a.json', { v: 1 }, '첫 저장')
    await store.save('a.json', { v: 2 }, '두 번째 저장')
    expect(await store.load('a.json')).toEqual({ v: 2 })
  })

  it('경로마다 다른 키를 쓴다', async () => {
    const store = new LocalStore()
    await store.save('a.json', { v: 1 }, '저장')
    await store.save('b.json', { v: 2 }, '저장')
    expect(await store.load('a.json')).toEqual({ v: 1 })
    expect(await store.load('b.json')).toEqual({ v: 2 })
  })

  it('망가진 값은 null로 본다', async () => {
    const store = new LocalStore()
    localStorage.setItem('curriculum:a.json', '{ 깨진 JSON')
    expect(await store.load('a.json')).toBeNull()
  })

  it('저장한 경로를 모두 열거한다', async () => {
    const store = new LocalStore()
    await store.save('2026/setting.json', { v: 1 }, '저장')
    await store.save('2026/hours.json', { v: 2 }, '저장')
    expect((await store.paths()).sort()).toEqual([
      '2026/hours.json',
      '2026/setting.json',
    ])
  })

  it('다른 앱의 키는 건드리지 않는다', async () => {
    const store = new LocalStore()
    localStorage.setItem('other-app', 'x')
    await store.save('a.json', { v: 1 }, '저장')
    expect(await store.paths()).toEqual(['a.json'])
  })
})
