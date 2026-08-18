import { describe, it, expect } from 'vitest'
import { MemoryStore } from '@/storage/memory'
import { paths, type SettingData } from '@/storage/types'

describe('MemoryStore', () => {
  it('없는 경로는 null이다', async () => {
    const store = new MemoryStore()
    expect(await store.load('2026/setting.json')).toBeNull()
  })

  it('저장한 것을 되읽는다', async () => {
    const store = new MemoryStore()
    const data: SettingData = {
      schoolName: '한빛초등학교',
      region: '경기',
      grade: 6,
      classNo: 7,
      teacherName: '홍길동',
    }
    await store.save(paths.setting(2026), data, '설정 저장')
    expect(await store.load<SettingData>(paths.setting(2026))).toEqual(data)
  })

  it('같은 경로에 다시 저장하면 덮어쓴다', async () => {
    const store = new MemoryStore()
    await store.save('a.json', { v: 1 }, '첫 저장')
    await store.save('a.json', { v: 2 }, '두 번째 저장')
    expect(await store.load('a.json')).toEqual({ v: 2 })
  })

  it('되읽은 값은 저장한 객체와 다른 참조다', async () => {
    const store = new MemoryStore()
    const original = { list: [1, 2, 3] }
    await store.save('a.json', original, '저장')
    const loaded = await store.load<typeof original>('a.json')
    expect(loaded).toEqual(original)
    expect(loaded).not.toBe(original)
  })

  it('저장 이력 메시지를 기록한다', async () => {
    const store = new MemoryStore()
    await store.save('a.json', { v: 1 }, '첫 저장')
    await store.save('a.json', { v: 2 }, '두 번째 저장')
    expect(store.history).toEqual([
      { path: 'a.json', message: '첫 저장' },
      { path: 'a.json', message: '두 번째 저장' },
    ])
  })
})

describe('paths', () => {
  it('학년도별로 폴더를 나눈다', () => {
    expect(paths.setting(2026)).toBe('2026/setting.json')
    expect(paths.calendar(2026)).toBe('2026/calendar.json')
    expect(paths.hours(2026)).toBe('2026/hours.json')
    expect(paths.textbook(2026)).toBe('2026/textbook.json')
  })
})
