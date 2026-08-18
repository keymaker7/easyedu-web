import { describe, it, expect } from 'vitest'
import { encodeContent, decodeContent } from '@/storage/base64'

describe('encodeContent / decodeContent', () => {
  it('영문을 왕복시킨다', () => {
    expect(decodeContent(encodeContent('hello'))).toBe('hello')
  })

  it('한글을 왕복시킨다', () => {
    const text = '한빛초등학교 6학년 7반 창의적체험활동'
    expect(decodeContent(encodeContent(text))).toBe(text)
  })

  it('JSON을 왕복시킨다', () => {
    const obj = { 과목: '국어', 시수: 196, 증감: -8 }
    expect(JSON.parse(decodeContent(encodeContent(JSON.stringify(obj))))).toEqual(obj)
  })

  it('빈 문자열을 왕복시킨다', () => {
    expect(decodeContent(encodeContent(''))).toBe('')
  })

  it('GitHub이 넣는 줄바꿈이 섞여도 읽는다', () => {
    const encoded = encodeContent('한빛초등학교')
    const withNewlines = encoded.replace(/(.{4})/g, '$1\n')
    expect(decodeContent(withNewlines)).toBe('한빛초등학교')
  })

  it('이모지처럼 4바이트 문자도 왕복시킨다', () => {
    expect(decodeContent(encodeContent('가나다 🎓 ABC'))).toBe('가나다 🎓 ABC')
  })
})
