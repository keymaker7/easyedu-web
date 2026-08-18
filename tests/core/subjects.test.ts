import { describe, it, expect } from 'vitest'
import { SUBJECTS, subjectsForGrade, subjectByCode, CERTIFIED_CODES } from '@/core/subjects'
import { currentSchoolYear } from '@/core/year'

describe('subjectsForGrade', () => {
  it('6학년은 교과 10개 + 창체 + 학교자율 = 12개다', () => {
    const list = subjectsForGrade(6)
    expect(list).toHaveLength(12)
    expect(list.map((s) => s.name)).toEqual([
      '국어', '사회', '도덕', '수학', '과학', '실과',
      '체육', '음악', '미술', '영어', '창의적체험활동', '학교자율시간',
    ])
  })

  it('1학년은 통합교과를 쓰고 사회·도덕이 없다', () => {
    const names = subjectsForGrade(1).map((s) => s.name)
    expect(names).toContain('바른생활')
    expect(names).toContain('슬기로운생활')
    expect(names).toContain('즐거운생활')
    expect(names).not.toContain('사회')
    expect(names).not.toContain('도덕')
  })

  it('실과는 5·6학년에만 있다', () => {
    expect(subjectsForGrade(4).map((s) => s.name)).not.toContain('실과')
    expect(subjectsForGrade(5).map((s) => s.name)).toContain('실과')
  })

  it('약칭은 모두 한 글자다', () => {
    for (const s of SUBJECTS) {
      expect(s.short).toHaveLength(1)
    }
  })

  it('코드는 중복되지 않는다', () => {
    const codes = SUBJECTS.map((s) => s.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('검인정 대상 코드는 모두 실재하는 과목이다', () => {
    for (const c of CERTIFIED_CODES) {
      expect(subjectByCode(c)).toBeDefined()
    }
  })

  it('없는 코드는 undefined다', () => {
    expect(subjectByCode('없는코드')).toBeUndefined()
  })
})

describe('currentSchoolYear', () => {
  it('3월 이후는 그 해가 학년도다', () => {
    expect(currentSchoolYear(new Date(2026, 2, 1))).toBe(2026)
    expect(currentSchoolYear(new Date(2026, 11, 31))).toBe(2026)
  })

  it('1~2월은 전년도가 학년도다', () => {
    expect(currentSchoolYear(new Date(2026, 0, 15))).toBe(2025)
    expect(currentSchoolYear(new Date(2026, 1, 28))).toBe(2025)
  })
})
