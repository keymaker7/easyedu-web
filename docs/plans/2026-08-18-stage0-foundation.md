# 원본 프로그램 웹 — 0단계(공통 기반) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 학년도·학사일정·시간배당·교과서를 입력하고 GitHub 비공개 저장소에 저장·조회하는 정적 웹앱을 만든다. 1단계(교육과정)가 올라탈 토대다.

**Architecture:** 서버가 없는 정적 SPA. 계산 로직은 `src/core/`에 순수 함수로 두고, 저장은 `src/storage/`의 `Store` 인터페이스 뒤에 숨긴다. 화면은 저장 방식을 모르므로 나중에 서버로 갈아탈 때 구현체 하나만 바꾼다.

**Tech Stack:** Vite / React 19 / TypeScript / React Router / Tailwind CSS v4 / Vitest / GitHub REST API / SheetJS

**설계 문서:** `docs/specs/2026-08-18-curriculum-web-design.md`

---

## 파일 구조

| 경로 | 책임 |
|---|---|
| `src/core/school-days.ts` | 학사일정 → 수업일수 계산 |
| `src/core/hour-diff.ts` | 기준/편성시수 → 증감시수·증감비율 |
| `src/core/term-split.ts` | 연간시수 → 학기별 배분 |
| `src/core/subjects.ts` | 과목 마스터 (상수) |
| `src/core/year.ts` | 현재 학년도 계산 |
| `src/storage/types.ts` | `Store` 인터페이스와 데이터 타입 |
| `src/storage/base64.ts` | UTF-8 ↔ base64 변환 |
| `src/storage/github.ts` | GitHub REST API 구현체 |
| `src/storage/memory.ts` | 테스트용 메모리 구현체 |
| `src/storage/StoreContext.tsx` | React 컨텍스트 + `useStore` |
| `src/lib/excel.ts` | 엑셀 파싱 |
| `src/components/Nav.tsx` | 상단 네비게이션 |
| `src/pages/Connect.tsx` | 저장소 연결 (토큰 입력) |
| `src/pages/Dashboard.tsx` | 대시보드 |
| `src/pages/SetupSchool.tsx` | 학교·학년반 |
| `src/pages/SetupCalendar.tsx` | 학사일정·공휴일 |
| `src/pages/SetupHours.tsx` | 시간배당 |
| `src/pages/SetupSplit.tsx` | 학기 배분 |
| `src/pages/SetupTextbook.tsx` | 검인정 교과서 |

`src/core/`는 React도 저장 계층도 import하지 않는다. 순수 TypeScript만 쓴다.

---

## Task 1: 프로젝트 셋업

**Files:**
- Create: `package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`

- [ ] **Step 1: Vite 프로젝트 생성**

```bash
cd /c/curriculum-web
npm create vite@latest . -- --template react-ts
```

기존 `docs/`, `.git`은 유지된다. 덮어쓰기를 물으면 기존 파일 유지를 택한다.

- [ ] **Step 2: 의존성 설치**

```bash
npm install
npm install react-router-dom xlsx
npm install -D vitest tailwindcss @tailwindcss/vite
```

- [ ] **Step 3: Vite 설정 작성**

`vite.config.ts`:

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // GitHub Pages는 https://<user>.github.io/<repo>/ 로 서빙되므로 base가 필요하다
  base: process.env.GITHUB_PAGES === 'true' ? '/curriculum-web/' : '/',
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
```

`vite.config.ts` 최상단에 다음 한 줄을 추가해 `test` 필드 타입을 인식시킨다:

```typescript
/// <reference types="vitest/config" />
```

- [ ] **Step 4: Tailwind 적용**

`src/index.css` 전체를 다음으로 교체:

```css
@import "tailwindcss";
```

- [ ] **Step 5: 스크립트 등록**

`package.json`의 `scripts`에 추가:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 6: 동작 확인**

Run: `npm run dev`
Expected: `http://localhost:5173`에 Vite 기본 페이지. Ctrl+C로 종료.

Run: `npm test`
Expected: `No test files found` (아직 테스트가 없으므로 정상)

- [ ] **Step 7: 커밋**

```bash
git add -A
git commit -m "chore: Vite + React + Tailwind + Vitest 셋업"
```

---

## Task 2: 수업일수 계산

학사일정에서 실제 수업일수를 센다. 시간배당·학기배분이 전부 이 값에 의존한다.

**Files:**
- Create: `src/core/school-days.ts`
- Test: `tests/core/school-days.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/core/school-days.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { countSchoolDays, type CalendarDay } from '@/core/school-days'

describe('countSchoolDays', () => {
  it('평일만 있으면 전부 수업일이다', () => {
    const days: CalendarDay[] = [
      { date: '2026-03-02', kind: 'class' },
      { date: '2026-03-03', kind: 'class' },
      { date: '2026-03-04', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-03-31')).toBe(3)
  })

  it('공휴일과 휴업일은 세지 않는다', () => {
    const days: CalendarDay[] = [
      { date: '2026-03-02', kind: 'class' },
      { date: '2026-03-03', kind: 'holiday', label: '삼일절' },
      { date: '2026-05-04', kind: 'closed', label: '학교장재량휴업일' },
      { date: '2026-03-04', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-05-31')).toBe(2)
  })

  it('방학은 세지 않는다', () => {
    const days: CalendarDay[] = [
      { date: '2026-07-24', kind: 'class' },
      { date: '2026-07-27', kind: 'vacation' },
    ]
    expect(countSchoolDays(days, '2026-07-01', '2026-07-31')).toBe(1)
  })

  it('기간 밖의 날짜는 세지 않는다', () => {
    const days: CalendarDay[] = [
      { date: '2026-02-28', kind: 'class' },
      { date: '2026-03-02', kind: 'class' },
      { date: '2026-09-01', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-07-24')).toBe(1)
  })

  it('경계일은 포함한다', () => {
    const days: CalendarDay[] = [
      { date: '2026-03-01', kind: 'class' },
      { date: '2026-07-24', kind: 'class' },
    ]
    expect(countSchoolDays(days, '2026-03-01', '2026-07-24')).toBe(2)
  })

  it('빈 배열이면 0이다', () => {
    expect(countSchoolDays([], '2026-03-01', '2026-07-24')).toBe(0)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/core/school-days.test.ts`
Expected: FAIL — `Failed to resolve import "@/core/school-days"`

- [ ] **Step 3: 최소 구현**

`src/core/school-days.ts`:

```typescript
export type DayKind = 'class' | 'holiday' | 'closed' | 'vacation'

export interface CalendarDay {
  /** ISO 날짜 (YYYY-MM-DD) */
  date: string
  kind: DayKind
  label?: string
}

/**
 * 기간 내 수업일수를 센다.
 * from/to는 경계 포함. 날짜가 ISO 문자열이라 사전순 비교가 곧 시간순 비교다.
 */
export function countSchoolDays(
  days: CalendarDay[],
  from: string,
  to: string,
): number {
  return days.filter(
    (d) => d.kind === 'class' && d.date >= from && d.date <= to,
  ).length
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/core/school-days.test.ts`
Expected: PASS — 6 passed

- [ ] **Step 5: 커밋**

```bash
git add src/core/school-days.ts tests/core/school-days.test.ts
git commit -m "feat: 수업일수 계산"
```

---

## Task 3: 증감시수·증감비율 계산

시간배당 화면의 핵심. 원본 스크린샷의 6학년 실제 값으로 검증한다.

**Files:**
- Create: `src/core/hour-diff.ts`
- Test: `tests/core/hour-diff.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/core/hour-diff.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { calcDiff, calcDiffRow, type AllocationRow } from '@/core/hour-diff'

describe('calcDiff', () => {
  it('편성이 기준보다 적으면 음수다', () => {
    expect(calcDiff(204, 196)).toEqual({ diff: -8, rate: -4 })
  })

  it('편성과 기준이 같으면 0이다', () => {
    expect(calcDiff(102, 102)).toEqual({ diff: 0, rate: 0 })
  })

  it('편성이 기준보다 많으면 양수다', () => {
    expect(calcDiff(100, 110)).toEqual({ diff: 10, rate: 10 })
  })

  it('비율은 반올림한다', () => {
    // -2/34 = -5.88% -> -6
    expect(calcDiff(34, 32)).toEqual({ diff: -2, rate: -6 })
    // -4/136 = -2.94% -> -3
    expect(calcDiff(136, 132)).toEqual({ diff: -4, rate: -3 })
    // -10/102 = -9.80% -> -10
    expect(calcDiff(102, 92)).toEqual({ diff: -10, rate: -10 })
  })

  it('기준이 0이면 비율은 0이다', () => {
    expect(calcDiff(0, 0)).toEqual({ diff: 0, rate: 0 })
    expect(calcDiff(0, 5)).toEqual({ diff: 5, rate: 0 })
  })
})

describe('calcDiffRow', () => {
  it('2026학년도 6학년 시간배당을 재현한다', () => {
    const rows: AllocationRow[] = [
      { subject: '국어', standard: 204, planned: 196 },
      { subject: '사회', standard: 102, planned: 98 },
      { subject: '도덕', standard: 34, planned: 32 },
      { subject: '수학', standard: 136, planned: 132 },
      { subject: '과학', standard: 102, planned: 102 },
      { subject: '실과', standard: 68, planned: 64 },
      { subject: '체육', standard: 102, planned: 102 },
      { subject: '음악', standard: 68, planned: 68 },
      { subject: '미술', standard: 68, planned: 68 },
      { subject: '영어', standard: 102, planned: 102 },
      { subject: '창체', standard: 102, planned: 92 },
    ]

    const result = calcDiffRow(rows)

    expect(result.rows.map((r) => r.diff)).toEqual([
      -8, -4, -2, -4, 0, -4, 0, 0, 0, 0, -10,
    ])
    expect(result.rows.map((r) => r.rate)).toEqual([
      -4, -4, -6, -3, 0, -6, 0, 0, 0, 0, -10,
    ])
    expect(result.total).toEqual({
      standard: 1088,
      planned: 1056,
      diff: -32,
      rate: -3,
    })
  })

  it('빈 배열이면 합계가 0이다', () => {
    expect(calcDiffRow([]).total).toEqual({
      standard: 0,
      planned: 0,
      diff: 0,
      rate: 0,
    })
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/core/hour-diff.test.ts`
Expected: FAIL — `Failed to resolve import "@/core/hour-diff"`

- [ ] **Step 3: 최소 구현**

`src/core/hour-diff.ts`:

```typescript
export interface AllocationRow {
  subject: string
  /** 국가 교육과정 기준시수 */
  standard: number
  /** 본교 편성시수 */
  planned: number
}

export interface Diff {
  diff: number
  /** 증감비율 (%). 정수로 반올림 */
  rate: number
}

export interface DiffTotal extends Diff {
  standard: number
  planned: number
}

/** 음수도 절대값 기준으로 반올림한다 (-5.5 -> -6). Math.round는 -5로 가므로 직접 처리. */
function roundHalfAway(n: number): number {
  return n < 0 ? -Math.round(-n) : Math.round(n)
}

export function calcDiff(standard: number, planned: number): Diff {
  const diff = planned - standard
  const rate = standard === 0 ? 0 : roundHalfAway((diff / standard) * 100)
  return { diff, rate }
}

/**
 * 제네릭인 이유: 호출부가 subjectCode 같은 필드를 얹은 행을 넘긴다.
 * 반환 타입이 그 필드를 그대로 유지해야 화면에서 key로 쓸 수 있다.
 */
export function calcDiffRow<T extends AllocationRow>(rows: T[]): {
  rows: (T & Diff)[]
  total: DiffTotal
} {
  const withDiff = rows.map((r) => ({
    ...r,
    ...calcDiff(r.standard, r.planned),
  }))

  const standard = rows.reduce((s, r) => s + r.standard, 0)
  const planned = rows.reduce((s, r) => s + r.planned, 0)

  return {
    rows: withDiff,
    total: { standard, planned, ...calcDiff(standard, planned) },
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/core/hour-diff.test.ts`
Expected: PASS — 7 passed

- [ ] **Step 5: 커밋**

```bash
git add src/core/hour-diff.ts tests/core/hour-diff.test.ts
git commit -m "feat: 증감시수/증감비율 계산"
```

---

## Task 4: 학기 배분 계산

연간 편성시수를 1·2학기로 나눈다. 수업일수 비례로 자동 계산하되 수동 조정을 허용한다.

`splitByTerm`은 Task 12의 화면이 바로 쓴다.
`applyOverrides`는 0단계 화면에서는 쓰지 않는다 — 화면이 행 단위로 처리하기 때문이다.
1단계에서 편성시수가 바뀌었을 때 전 과목을 한 번에 재계산하는 용도로 쓴다.
지금 함께 만들어 두는 이유는 두 경로가 같은 규칙을 쓰도록 보장하기 위해서다.

**Files:**
- Create: `src/core/term-split.ts`
- Test: `tests/core/term-split.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/core/term-split.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import {
  splitByTerm,
  applyOverrides,
  type SplitInput,
  type SubjectTermHours,
} from '@/core/term-split'

describe('splitByTerm', () => {
  const input: SplitInput = { days1: 98, days2: 92 }

  it('수업일수 비례로 나눈다', () => {
    // 196 * 98/190 = 101.09 -> 101
    expect(splitByTerm(196, input)).toEqual({ term1: 101, term2: 95 })
  })

  it('반올림한다', () => {
    // 32 * 98/190 = 16.50 -> 17
    expect(splitByTerm(32, input)).toEqual({ term1: 17, term2: 15 })
    // 132 * 98/190 = 68.08 -> 68
    expect(splitByTerm(132, input)).toEqual({ term1: 68, term2: 64 })
  })

  it('합계가 항상 원본과 같다', () => {
    for (const total of [0, 1, 7, 33, 68, 102, 196, 1056]) {
      const { term1, term2 } = splitByTerm(total, input)
      expect(term1 + term2).toBe(total)
    }
  })

  it('0이면 둘 다 0이다', () => {
    expect(splitByTerm(0, input)).toEqual({ term1: 0, term2: 0 })
  })

  it('수업일수 합이 0이면 전부 1학기에 넣는다', () => {
    expect(splitByTerm(100, { days1: 0, days2: 0 })).toEqual({
      term1: 100,
      term2: 0,
    })
  })

  it('2026학년도 6학년 자동계산 결과를 재현한다', () => {
    const planned = [196, 98, 32, 132, 102, 64, 102, 68, 68, 102, 92]
    const term1 = planned.map((p) => splitByTerm(p, input).term1)
    // 창체(마지막)를 뺀 나머지는 원본 화면과 일치한다
    expect(term1.slice(0, 10)).toEqual([101, 51, 17, 68, 53, 33, 53, 35, 35, 53])
    // 창체는 자동계산이 47이고, 원본 화면은 48로 수동 조정되어 있다
    expect(term1[10]).toBe(47)
  })
})

describe('applyOverrides', () => {
  it('수동 조정값이 자동계산을 덮어쓴다', () => {
    const auto: SubjectTermHours[] = [
      { subject: '창체', term1: 47, term2: 45 },
      { subject: '국어', term1: 101, term2: 95 },
    ]
    expect(applyOverrides(auto, { 창체: 48 })).toEqual([
      { subject: '창체', term1: 48, term2: 44 },
      { subject: '국어', term1: 101, term2: 95 },
    ])
  })

  it('조정값이 없으면 그대로 둔다', () => {
    const auto: SubjectTermHours[] = [{ subject: '국어', term1: 101, term2: 95 }]
    expect(applyOverrides(auto, {})).toEqual(auto)
  })

  it('조정 후에도 학기 합계는 연간 시수와 같다', () => {
    const auto: SubjectTermHours[] = [{ subject: '창체', term1: 47, term2: 45 }]
    const result = applyOverrides(auto, { 창체: 48 })
    expect(result[0].term1 + result[0].term2).toBe(92)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/core/term-split.test.ts`
Expected: FAIL — `Failed to resolve import "@/core/term-split"`

- [ ] **Step 3: 최소 구현**

`src/core/term-split.ts`:

```typescript
export interface SplitInput {
  /** 1학기 수업일수 */
  days1: number
  /** 2학기 수업일수 */
  days2: number
}

export interface TermHours {
  term1: number
  term2: number
}

export interface SubjectTermHours extends TermHours {
  subject: string
}

/**
 * 연간 시수를 수업일수 비례로 학기 배분한다.
 * 1학기를 반올림으로 정하고 2학기는 나머지를 받는다 -> 합계가 항상 보존된다.
 */
export function splitByTerm(
  total: number,
  { days1, days2 }: SplitInput,
): TermHours {
  const totalDays = days1 + days2
  if (totalDays === 0) return { term1: total, term2: 0 }

  const term1 = Math.round((total * days1) / totalDays)
  return { term1, term2: total - term1 }
}

/**
 * 자동계산 결과에 수동 조정값을 얹는다.
 * 1학기 값만 지정하고 2학기는 연간 시수에서 뺀 나머지로 재계산한다.
 */
export function applyOverrides(
  rows: SubjectTermHours[],
  overrides: Record<string, number>,
): SubjectTermHours[] {
  return rows.map((r) => {
    const override = overrides[r.subject]
    if (override === undefined) return r
    const total = r.term1 + r.term2
    return { subject: r.subject, term1: override, term2: total - override }
  })
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/core/term-split.test.ts`
Expected: PASS — 9 passed

- [ ] **Step 5: 전체 테스트 확인**

Run: `npm test`
Expected: PASS — 3 test files, 22 passed

- [ ] **Step 6: 커밋**

```bash
git add src/core/term-split.ts tests/core/term-split.test.ts
git commit -m "feat: 학기별 시수 배분 (수업일수 비례 + 수동 조정)"
```

---

## Task 5: 과목 마스터와 학년도 헬퍼

DB가 없으므로 과목은 코드 상수로 둔다.

**Files:**
- Create: `src/core/subjects.ts`, `src/core/year.ts`
- Test: `tests/core/subjects.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/core/subjects.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { SUBJECTS, subjectsForGrade, CERTIFIED_CODES } from '@/core/subjects'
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
    const codes = new Set(SUBJECTS.map((s) => s.code))
    for (const c of CERTIFIED_CODES) {
      expect(codes.has(c)).toBe(true)
    }
  })
})

describe('currentSchoolYear', () => {
  it('3월 이후는 그 해가 학년도다', () => {
    expect(currentSchoolYear(new Date('2026-03-01T00:00:00Z'))).toBe(2026)
    expect(currentSchoolYear(new Date('2026-12-31T00:00:00Z'))).toBe(2026)
  })

  it('1~2월은 전년도가 학년도다', () => {
    expect(currentSchoolYear(new Date('2026-01-15T00:00:00Z'))).toBe(2025)
    expect(currentSchoolYear(new Date('2026-02-28T00:00:00Z'))).toBe(2025)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/core/subjects.test.ts`
Expected: FAIL — `Failed to resolve import "@/core/subjects"`

- [ ] **Step 3: 최소 구현**

`src/core/subjects.ts`:

```typescript
export type SubjectKind = '교과' | '창체' | '학교자율'

export interface Subject {
  code: string
  name: string
  /** 연간시간표 셀에 쓰는 1글자 약칭 (원본 화면 기준) */
  short: string
  kind: SubjectKind
  gradeFrom: number
  gradeTo: number
}

export const SUBJECTS: Subject[] = [
  { code: 'kor',  name: '국어',           short: '국', kind: '교과',     gradeFrom: 1, gradeTo: 6 },
  { code: 'soc',  name: '사회',           short: '사', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'mor',  name: '도덕',           short: '도', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'mat',  name: '수학',           short: '수', kind: '교과',     gradeFrom: 1, gradeTo: 6 },
  { code: 'sci',  name: '과학',           short: '과', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'prac', name: '실과',           short: '실', kind: '교과',     gradeFrom: 5, gradeTo: 6 },
  { code: 'pe',   name: '체육',           short: '체', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'mus',  name: '음악',           short: '음', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'art',  name: '미술',           short: '미', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'eng',  name: '영어',           short: '영', kind: '교과',     gradeFrom: 3, gradeTo: 6 },
  { code: 'bar',  name: '바른생활',       short: '바', kind: '교과',     gradeFrom: 1, gradeTo: 2 },
  { code: 'seul', name: '슬기로운생활',   short: '슬', kind: '교과',     gradeFrom: 1, gradeTo: 2 },
  { code: 'jeul', name: '즐거운생활',     short: '즐', kind: '교과',     gradeFrom: 1, gradeTo: 2 },
  { code: 'cre',  name: '창의적체험활동', short: '창', kind: '창체',     gradeFrom: 1, gradeTo: 6 },
  { code: 'auto', name: '학교자율시간',   short: '자', kind: '학교자율', gradeFrom: 1, gradeTo: 6 },
]

/** 국어·도덕은 국정이라 검인정 선택 대상이 아니다 */
export const CERTIFIED_CODES = [
  'soc', 'mat', 'sci', 'prac', 'pe', 'mus', 'art', 'eng',
]

export function subjectsForGrade(grade: number): Subject[] {
  return SUBJECTS.filter((s) => s.gradeFrom <= grade && grade <= s.gradeTo)
}

export function subjectByCode(code: string): Subject | undefined {
  return SUBJECTS.find((s) => s.code === code)
}
```

`src/core/year.ts`:

```typescript
/** 학년도는 3월 시작이다. 1~2월은 전년도 학년도로 친다. */
export function currentSchoolYear(now: Date = new Date()): number {
  return now.getMonth() + 1 >= 3 ? now.getFullYear() : now.getFullYear() - 1
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/core/subjects.test.ts`
Expected: PASS — 8 passed

`SUBJECTS` 순서가 테스트의 기대 순서와 다르면 배열 순서를 고친다.
6학년 필터 결과가 국어→사회→도덕→수학→과학→실과→체육→음악→미술→영어→창체→학교자율 순이어야 한다.

- [ ] **Step 5: 커밋**

```bash
git add src/core/subjects.ts src/core/year.ts tests/core/subjects.test.ts
git commit -m "feat: 과목 마스터 + 학년도 계산"
```

---

## Task 6: base64 변환

GitHub API는 파일 내용을 base64로 주고받는다. 한글이 깨지지 않아야 한다.

**Files:**
- Create: `src/storage/base64.ts`
- Test: `tests/storage/base64.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/storage/base64.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { encodeContent, decodeContent } from '@/storage/base64'

describe('encodeContent / decodeContent', () => {
  it('영문을 왕복시킨다', () => {
    expect(decodeContent(encodeContent('hello'))).toBe('hello')
  })

  it('한글을 왕복시킨다', () => {
    const text = '별빛초등학교 6학년 7반 창의적체험활동'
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
    const encoded = encodeContent('별빛초등학교')
    const withNewlines = encoded.replace(/(.{4})/g, '$1\n')
    expect(decodeContent(withNewlines)).toBe('별빛초등학교')
  })

  it('이모지처럼 4바이트 문자도 왕복시킨다', () => {
    expect(decodeContent(encodeContent('가나다 🎓 ABC'))).toBe('가나다 🎓 ABC')
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/storage/base64.test.ts`
Expected: FAIL — `Failed to resolve import "@/storage/base64"`

- [ ] **Step 3: 최소 구현**

`src/storage/base64.ts`:

```typescript
/**
 * UTF-8 문자열을 base64로 만든다.
 * btoa는 Latin-1만 받으므로 바이트 단위로 풀어서 넘긴다.
 */
export function encodeContent(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

/**
 * base64를 UTF-8 문자열로 되돌린다.
 * GitHub API는 60자마다 줄바꿈을 넣어 주므로 공백을 먼저 걷어낸다.
 */
export function decodeContent(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''))
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/storage/base64.test.ts`
Expected: PASS — 6 passed

- [ ] **Step 5: 커밋**

```bash
git add src/storage/base64.ts tests/storage/base64.test.ts
git commit -m "feat: UTF-8 base64 변환"
```

---

## Task 7: Store 인터페이스와 데이터 타입

화면이 의존할 유일한 저장 계약이다. 나중에 서버로 갈아탈 때 이 인터페이스만 다시 구현한다.

**Files:**
- Create: `src/storage/types.ts`, `src/storage/memory.ts`
- Test: `tests/storage/memory.test.ts`

- [ ] **Step 1: 인터페이스와 타입 작성**

`src/storage/types.ts`:

```typescript
import type { DayKind } from '@/core/school-days'

/** 학교·학년반. `2026/setting.json` */
export interface SettingData {
  schoolName: string
  region: string
  grade: number
  classNo: number
  teacherName: string
}

/** 학사일정. `2026/calendar.json` */
export interface CalendarData {
  terms: {
    semester: 1 | 2
    startDate: string
    endDate: string
  }[]
  days: {
    date: string
    kind: DayKind
    label: string
  }[]
}

/** 시간배당. `2026/hours.json` */
export interface HoursData {
  grade: number
  rows: {
    subjectCode: string
    standardHours: number
    plannedHours: number
    /** null이면 자동계산값을 쓴다 */
    term1Hours: number | null
  }[]
}

/** 검인정 교과서. `2026/textbook.json` */
export interface TextbookData {
  grade: number
  rows: {
    subjectCode: string
    publisher: string
  }[]
}

/**
 * 저장 계층 계약.
 * 화면과 계산 로직은 이 인터페이스만 안다. GitHub인지 서버인지 모른다.
 */
export interface Store {
  /** 없으면 null. 파싱 실패도 null로 본다 */
  load<T>(path: string): Promise<T | null>
  /** message는 저장 이력에 남는 설명이다 */
  save<T>(path: string, data: T, message: string): Promise<void>
}

export const paths = {
  setting: (year: number) => `${year}/setting.json`,
  calendar: (year: number) => `${year}/calendar.json`,
  hours: (year: number) => `${year}/hours.json`,
  textbook: (year: number) => `${year}/textbook.json`,
}
```

- [ ] **Step 2: 실패하는 테스트 작성**

`tests/storage/memory.test.ts`:

```typescript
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
      schoolName: '별빛초등학교',
      region: '샘플',
      grade: 6,
      classNo: 7,
      teacherName: '김지구',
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
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `npx vitest run tests/storage/memory.test.ts`
Expected: FAIL — `Failed to resolve import "@/storage/memory"`

- [ ] **Step 4: 최소 구현**

`src/storage/memory.ts`:

```typescript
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
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `npx vitest run tests/storage/memory.test.ts`
Expected: PASS — 5 passed

- [ ] **Step 6: 커밋**

```bash
git add src/storage/types.ts src/storage/memory.ts tests/storage/memory.test.ts
git commit -m "feat: Store 인터페이스 + 메모리 구현체"
```

---

## Task 8: GitHub 저장소 구현체

**Files:**
- Create: `src/storage/github.ts`
- Test: `tests/storage/github.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/storage/github.test.ts`:

```typescript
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
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/storage/github.test.ts`
Expected: FAIL — `Failed to resolve import "@/storage/github"`

- [ ] **Step 3: 최소 구현**

`src/storage/github.ts`:

```typescript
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

  constructor(private config: GitHubConfig) {}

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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/storage/github.test.ts`
Expected: PASS — 8 passed

- [ ] **Step 5: 커밋**

```bash
git add src/storage/github.ts tests/storage/github.test.ts
git commit -m "feat: GitHub 저장소 구현체"
```

---

## Task 9: 저장소 연결 화면

**Files:**
- Create: `src/storage/StoreContext.tsx`, `src/pages/Connect.tsx`

- [ ] **Step 1: 컨텍스트 작성**

`src/storage/StoreContext.tsx`:

```tsx
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { GitHubStore, type GitHubConfig } from './github'
import type { Store } from './types'

const STORAGE_KEY = 'curriculum.github'

function readConfig(): GitHubConfig | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const c = JSON.parse(raw) as GitHubConfig
    return c.owner && c.repo && c.token ? c : null
  } catch {
    return null
  }
}

interface Ctx {
  store: Store | null
  config: GitHubConfig | null
  connect: (config: GitHubConfig) => void
  disconnect: () => void
}

const StoreCtx = createContext<Ctx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<GitHubConfig | null>(readConfig)

  const value = useMemo<Ctx>(
    () => ({
      config,
      store: config ? new GitHubStore(config) : null,
      connect: (c) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(c))
        setConfig(c)
      },
      disconnect: () => {
        localStorage.removeItem(STORAGE_KEY)
        setConfig(null)
      },
    }),
    [config],
  )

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
```

- [ ] **Step 2: 연결 화면 작성**

`src/pages/Connect.tsx`:

```tsx
import { useState, type FormEvent } from 'react'
import { GitHubStore } from '@/storage/github'
import { useStoreCtx } from '@/storage/StoreContext'

const INPUT =
  'w-full rounded border border-gray-300 px-3 py-2 focus:border-teal-500 focus:outline-none'

export function Connect() {
  const { connect } = useStoreCtx()
  const [owner, setOwner] = useState('')
  const [repo, setRepo] = useState('curriculum-data')
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      // 실제로 읽어 봐서 권한이 있는지 확인한다. 없는 파일이면 null이 정상이다.
      await new GitHubStore({ owner, repo, token }).load('.probe')
      connect({ owner, repo, token })
    } catch (err) {
      setError(err instanceof Error ? err.message : '연결하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center
                     bg-gradient-to-br from-teal-400 to-emerald-300 p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-lg bg-white/95 p-8 shadow-xl">
        <h1 className="mb-1 text-2xl font-bold text-teal-800">교육과정 관리</h1>
        <p className="mb-6 text-sm text-gray-500">데이터 저장소에 연결합니다</p>

        <label className="mt-3 block text-sm text-gray-700">GitHub 사용자명</label>
        <input value={owner} onChange={(e) => setOwner(e.target.value)} className={INPUT} required />

        <label className="mt-3 block text-sm text-gray-700">데이터 저장소 이름</label>
        <input value={repo} onChange={(e) => setRepo(e.target.value)} className={INPUT} required />

        <label className="mt-3 block text-sm text-gray-700">액세스 토큰</label>
        <input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className={INPUT}
          required
        />

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={busy}
          className="mt-5 w-full rounded bg-teal-600 py-2 text-white
                     hover:bg-teal-700 disabled:opacity-50"
        >
          {busy ? '확인 중…' : '연결'}
        </button>

        <details className="mt-5 text-sm text-gray-600">
          <summary className="cursor-pointer">토큰 만드는 법</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>GitHub에서 <b>비공개</b> 저장소를 하나 만든다 (예: curriculum-data)</li>
            <li>Settings → Developer settings → Personal access tokens → Fine-grained tokens</li>
            <li>Repository access는 <b>그 저장소 하나만</b> 고른다</li>
            <li>Permissions에서 <b>Contents: Read and write</b>만 준다</li>
            <li>발급된 토큰을 위에 붙여넣는다</li>
          </ol>
          <p className="mt-2">
            토큰은 이 브라우저에만 저장됩니다. 공용 PC에서는 쓰지 마세요.
          </p>
        </details>
      </form>
    </main>
  )
}
```

- [ ] **Step 3: 커밋**

```bash
git add src/storage/StoreContext.tsx src/pages/Connect.tsx
git commit -m "feat: 저장소 연결 화면"
```

---

## Task 10: 앱 셸과 라우팅

**Files:**
- Create: `src/components/Nav.tsx`, `src/pages/Dashboard.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`

- [ ] **Step 1: 네비게이션 작성**

`src/components/Nav.tsx`:

```tsx
import { Link } from 'react-router-dom'
import { useStoreCtx } from '@/storage/StoreContext'

const ITEMS = [
  { to: '/setup', label: '학교·학년반' },
  { to: '/setup/calendar', label: '학사일정' },
  { to: '/setup/hours', label: '시간배당' },
  { to: '/setup/split', label: '학기배분' },
  { to: '/setup/textbook', label: '교과서' },
]

export function Nav({ title }: { title: string }) {
  const { disconnect } = useStoreCtx()

  return (
    <header className="bg-gradient-to-r from-blue-600 to-blue-400 px-4 py-2 text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-4">
        <Link to="/" className="font-bold">{title}</Link>
        <nav className="flex flex-wrap gap-1 text-sm">
          {ITEMS.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              className="rounded bg-white/15 px-3 py-1 hover:bg-white/30"
            >
              {i.label}
            </Link>
          ))}
        </nav>
        <button
          onClick={disconnect}
          className="ml-auto rounded bg-white/15 px-3 py-1 text-sm hover:bg-white/30"
        >
          연결 해제
        </button>
      </div>
    </header>
  )
}
```

- [ ] **Step 2: 대시보드 작성**

`src/pages/Dashboard.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/storage/StoreContext'
import { paths, type SettingData, type CalendarData } from '@/storage/types'
import { countSchoolDays } from '@/core/school-days'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

const MODULES = [
  { to: '/setup/calendar', label: '학사일정', desc: '공휴일 · 휴업일' },
  { to: '/setup/hours', label: '시간배당', desc: '기준 · 편성 · 증감' },
  { to: '/setup/split', label: '학기배분', desc: '수업일수 비례' },
  { to: '/setup/textbook', label: '교과서', desc: '검인정 선택' },
  { to: '/setup', label: '학교·학년반', desc: '기본 설정' },
]

export function Dashboard() {
  const store = useStore()
  const year = currentSchoolYear()
  const [setting, setSetting] = useState<SettingData | null>(null)
  const [calendar, setCalendar] = useState<CalendarData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      store.load<SettingData>(paths.setting(year)),
      store.load<CalendarData>(paths.calendar(year)),
    ])
      .then(([s, c]) => {
        setSetting(s)
        setCalendar(c)
      })
      .finally(() => setLoading(false))
  }, [store, year])

  const title = setting
    ? `${setting.schoolName}${setting.region ? `(${setting.region})` : ''} ` +
      `${setting.grade}학년 ${setting.classNo}반`
    : '교육과정 관리'

  return (
    <>
      <Nav title={title} />
      <main className="mx-auto max-w-4xl p-8">
        <h1 className="mb-6 text-xl font-bold">{year}학년도</h1>

        {loading && <p className="text-gray-500">불러오는 중…</p>}

        {!loading && !setting && (
          <p className="mb-6 rounded border border-amber-400 bg-amber-50 p-4 text-sm">
            학교·학년반 설정이 비어 있습니다.{' '}
            <Link to="/setup" className="font-semibold text-teal-700 underline">
              먼저 설정하세요.
            </Link>
          </p>
        )}

        <section className="mb-8 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          {[1, 2].map((sem) => {
            const t = calendar?.terms.find((x) => x.semester === sem)
            const schoolDays = t
              ? countSchoolDays(calendar!.days, t.startDate, t.endDate)
              : 0
            return (
              <div key={sem} className="rounded border border-gray-300 bg-white p-4">
                <div className="font-semibold">{sem}학기</div>
                <div className="mt-1 text-gray-600">
                  {t ? `${t.startDate} ~ ${t.endDate}` : '기간 미설정'}
                </div>
                <div className="mt-1 text-lg font-bold text-teal-700">
                  수업일수 {schoolDays}일
                </div>
              </div>
            )
          })}
        </section>

        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {MODULES.map((m) => (
            <Link
              key={m.to}
              to={m.to}
              className="rounded border border-gray-300 bg-white p-6 text-center
                         hover:border-teal-500 hover:shadow"
            >
              <div className="font-semibold text-teal-800">{m.label}</div>
              <div className="mt-1 text-xs text-gray-500">{m.desc}</div>
            </Link>
          ))}
        </section>
      </main>
    </>
  )
}
```

- [ ] **Step 3: 앱 라우팅 작성**

`src/App.tsx` 전체를 다음으로 교체:

```tsx
import { HashRouter, Routes, Route } from 'react-router-dom'
import { StoreProvider, useStoreCtx } from '@/storage/StoreContext'
import { Connect } from '@/pages/Connect'
import { Dashboard } from '@/pages/Dashboard'
import { SetupSchool } from '@/pages/SetupSchool'
import { SetupCalendar } from '@/pages/SetupCalendar'
import { SetupHours } from '@/pages/SetupHours'
import { SetupSplit } from '@/pages/SetupSplit'
import { SetupTextbook } from '@/pages/SetupTextbook'

function Routed() {
  const { store } = useStoreCtx()
  if (!store) return <Connect />

  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/setup" element={<SetupSchool />} />
      <Route path="/setup/calendar" element={<SetupCalendar />} />
      <Route path="/setup/hours" element={<SetupHours />} />
      <Route path="/setup/split" element={<SetupSplit />} />
      <Route path="/setup/textbook" element={<SetupTextbook />} />
    </Routes>
  )
}

export default function App() {
  return (
    <StoreProvider>
      {/* GitHub Pages는 SPA 라우팅을 지원하지 않아 HashRouter를 쓴다 */}
      <HashRouter>
        <Routed />
      </HashRouter>
    </StoreProvider>
  )
}
```

`src/main.tsx`가 `App`을 기본 내보내기로 import하는지 확인한다.
Vite 템플릿은 이미 그렇게 되어 있다.

- [ ] **Step 4: 검색엔진 차단**

`public/robots.txt`:

```
User-agent: *
Disallow: /
```

- [ ] **Step 5: 커밋**

Task 11~15의 페이지가 아직 없어 지금은 빌드가 실패한다. 정상이다.

```bash
git add src/App.tsx src/components/Nav.tsx src/pages/Dashboard.tsx public/robots.txt
git commit -m "feat: 앱 셸 + 라우팅 + 대시보드"
```

---

## Task 11: 학교·학년반 설정 화면

**Files:**
- Create: `src/pages/SetupSchool.tsx`

- [ ] **Step 1: 화면 작성**

`src/pages/SetupSchool.tsx`:

```tsx
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useStore } from '@/storage/StoreContext'
import { paths, type SettingData } from '@/storage/types'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

const INPUT =
  'w-full rounded border border-gray-300 px-3 py-2 focus:border-teal-500 focus:outline-none'

const EMPTY: SettingData = {
  schoolName: '',
  region: '',
  grade: 6,
  classNo: 1,
  teacherName: '',
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-3">
      <label className="text-sm text-gray-700">{label}</label>
      {children}
    </div>
  )
}

export function SetupSchool() {
  const store = useStore()
  const year = currentSchoolYear()
  const [data, setData] = useState<SettingData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    store
      .load<SettingData>(paths.setting(year))
      .then((d) => d && setData(d))
      .finally(() => setLoading(false))
  }, [store, year])

  function set<K extends keyof SettingData>(key: K, value: SettingData[K]) {
    setData((prev) => ({ ...prev, [key]: value }))
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!data.schoolName.trim()) return setMessage('학교명을 입력하세요.')
    if (data.grade < 1 || data.grade > 6) return setMessage('학년은 1~6이어야 합니다.')
    if (data.classNo < 1) return setMessage('반은 1 이상이어야 합니다.')

    setBusy(true)
    setMessage('')
    try {
      await store.save(paths.setting(year), data, `${year} 학교·학년반 설정`)
      setMessage('저장했습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Nav title="교육과정 관리" />
      <main className="mx-auto max-w-2xl p-8">
        <h1 className="mb-6 text-xl font-bold">학교 · 학년반 설정</h1>

        {loading ? (
          <p className="text-gray-500">불러오는 중…</p>
        ) : (
          <form onSubmit={save} className="space-y-4">
            <Field label="학년도">
              <span className="px-3 py-2">{year}학년도</span>
            </Field>

            <Field label="학교명">
              <input
                value={data.schoolName}
                onChange={(e) => set('schoolName', e.target.value)}
                className={INPUT}
              />
            </Field>

            <Field label="지역">
              <input
                value={data.region}
                onChange={(e) => set('region', e.target.value)}
                placeholder="경기"
                className={INPUT}
              />
            </Field>

            <Field label="학년">
              <select
                value={data.grade}
                onChange={(e) => set('grade', Number(e.target.value))}
                className={INPUT}
              >
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={g}>{g}학년</option>
                ))}
              </select>
            </Field>

            <Field label="반">
              <input
                type="number"
                min={1}
                value={data.classNo}
                onChange={(e) => set('classNo', Number(e.target.value) || 1)}
                className={INPUT}
              />
            </Field>

            <Field label="담임교사">
              <input
                value={data.teacherName}
                onChange={(e) => set('teacherName', e.target.value)}
                className={INPUT}
              />
            </Field>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-teal-600 px-6 py-2 text-white
                           hover:bg-teal-700 disabled:opacity-50"
              >
                {busy ? '저장 중…' : '저장'}
              </button>
              {message && <span className="text-sm text-gray-700">{message}</span>}
            </div>
          </form>
        )}
      </main>
    </>
  )
}
```

- [ ] **Step 2: 커밋**

```bash
git add src/pages/SetupSchool.tsx
git commit -m "feat: 학교/학년반 설정 화면"
```

---

## Task 12: 학사일정 화면

**Files:**
- Create: `src/pages/SetupCalendar.tsx`

- [ ] **Step 1: 화면 작성**

`src/pages/SetupCalendar.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { useStore } from '@/storage/StoreContext'
import { paths, type CalendarData } from '@/storage/types'
import { countSchoolDays, type DayKind } from '@/core/school-days'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

const KIND_LABEL: Record<DayKind, string> = {
  class: '수업일', holiday: '공휴일', closed: '휴업일', vacation: '방학',
}
const KIND_COLOR: Record<DayKind, string> = {
  class: 'bg-white', holiday: 'bg-red-100', closed: 'bg-orange-100', vacation: 'bg-gray-200',
}

const INPUT = 'rounded border border-gray-300 px-2 py-1 text-sm'
const BTN = 'rounded bg-teal-600 px-4 py-1 text-sm text-white hover:bg-teal-700 disabled:opacity-50'

const EMPTY: CalendarData = {
  terms: [
    { semester: 1, startDate: '', endDate: '' },
    { semester: 2, startDate: '', endDate: '' },
  ],
  days: [],
}

/** from~to의 평일을 ISO 날짜 배열로 만든다. UTC 기준이라 시간대 밀림이 없다 */
function weekdaysBetween(from: string, to: string): string[] {
  const out: string[] = []
  const cursor = new Date(`${from}T00:00:00Z`)
  const end = new Date(`${to}T00:00:00Z`)
  while (cursor <= end) {
    const dow = cursor.getUTCDay()
    if (dow !== 0 && dow !== 6) out.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return out
}

export function SetupCalendar() {
  const store = useStore()
  const year = currentSchoolYear()
  const [data, setData] = useState<CalendarData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    store
      .load<CalendarData>(paths.calendar(year))
      .then((d) => d && setData(d))
      .finally(() => setLoading(false))
  }, [store, year])

  async function persist(next: CalendarData, message: string) {
    setData(next)
    setBusy(true)
    try {
      await store.save(paths.calendar(year), next, message)
      setMessage('저장했습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  function setTerm(semester: 1 | 2, startDate: string, endDate: string) {
    const terms = data.terms.map((t) =>
      t.semester === semester ? { ...t, startDate, endDate } : t,
    )
    void persist({ ...data, terms }, `${year} ${semester}학기 기간 설정`)
  }

  function fillWeekdays(from: string, to: string) {
    const taken = new Set(data.days.map((d) => d.date))
    const added = weekdaysBetween(from, to)
      .filter((date) => !taken.has(date))
      .map((date) => ({ date, kind: 'class' as DayKind, label: '' }))
    void persist(
      { ...data, days: [...data.days, ...added] },
      `${year} 평일 ${added.length}일 수업일 지정`,
    )
  }

  function setDay(date: string, kind: DayKind, label: string) {
    const days = data.days.map((d) => (d.date === date ? { date, kind, label } : d))
    setSelected('')
    void persist({ ...data, days }, `${date} ${KIND_LABEL[kind]}로 변경`)
  }

  const t1 = data.terms.find((t) => t.semester === 1)
  const t2 = data.terms.find((t) => t.semester === 2)
  const days1 = t1?.startDate ? countSchoolDays(data.days, t1.startDate, t1.endDate) : 0
  const days2 = t2?.startDate ? countSchoolDays(data.days, t2.startDate, t2.endDate) : 0
  const total = days1 + days2
  const ratio = total > 0 ? Math.round((days1 / total) * 100) : 0

  const current = data.days.find((d) => d.date === selected)

  return (
    <>
      <Nav title="교육과정 관리" />
      <main className="mx-auto max-w-5xl p-8">
        <h1 className="mb-1 text-xl font-bold">학사일정 · 공휴일</h1>
        <p className="mb-6 text-sm text-gray-500">
          수업일로 지정한 날만 시수 계산에 들어갑니다.
          {message && <span className="ml-3 text-teal-700">{message}</span>}
        </p>

        {loading ? (
          <p className="text-gray-500">불러오는 중…</p>
        ) : (
          <div className="space-y-8">
            <section className="rounded border border-gray-300 p-4">
              <h2 className="mb-3 font-semibold">학기 기간</h2>
              {([1, 2] as const).map((sem) => {
                const t = data.terms.find((x) => x.semester === sem)
                const count = sem === 1 ? days1 : days2
                return (
                  <form
                    key={sem}
                    onSubmit={(e) => {
                      e.preventDefault()
                      const fd = new FormData(e.currentTarget)
                      setTerm(sem, String(fd.get('start')), String(fd.get('end')))
                    }}
                    className="mb-2 flex flex-wrap items-center gap-2"
                  >
                    <span className="w-16 text-sm">{sem}학기</span>
                    <input type="date" name="start" defaultValue={t?.startDate} className={INPUT} />
                    <span>~</span>
                    <input type="date" name="end" defaultValue={t?.endDate} className={INPUT} />
                    <button type="submit" disabled={busy} className={BTN}>저장</button>
                    <span className="ml-2 text-sm font-semibold text-teal-700">
                      수업일수 {count}일
                    </span>
                  </form>
                )
              })}

              {total > 0 && (
                <p className="mt-3 text-sm text-gray-600">
                  수업일수 비례 = <b>{ratio} : {100 - ratio}</b>
                </p>
              )}
            </section>

            <section className="rounded border border-gray-300 p-4">
              <h2 className="mb-3 font-semibold">평일 일괄 채우기</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const fd = new FormData(e.currentTarget)
                  fillWeekdays(String(fd.get('from')), String(fd.get('to')))
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input type="date" name="from" defaultValue={t1?.startDate} className={INPUT} required />
                <span>~</span>
                <input type="date" name="to" defaultValue={t2?.endDate} className={INPUT} required />
                <button type="submit" disabled={busy} className={BTN}>
                  평일을 수업일로 채우기
                </button>
              </form>
              <p className="mt-2 text-sm text-gray-500">
                주말은 제외합니다. 이미 지정한 날은 그대로 둡니다.
                채운 뒤 공휴일·휴업일만 바꾸세요.
              </p>
            </section>

            <section className="rounded border border-gray-300 p-4">
              <h2 className="mb-3 font-semibold">
                지정된 날짜{' '}
                <span className="font-normal text-gray-500">({data.days.length}일)</span>
              </h2>

              <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
                {data.days
                  .slice()
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((d) => (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => setSelected(d.date)}
                      title={d.label}
                      className={`rounded border px-1 py-1 text-xs ${KIND_COLOR[d.kind]} ${
                        selected === d.date
                          ? 'border-teal-600 ring-2 ring-teal-400'
                          : 'border-gray-300'
                      }`}
                    >
                      <div>{d.date.slice(5)}</div>
                      <div className="text-[10px] text-gray-600">{KIND_LABEL[d.kind]}</div>
                    </button>
                  ))}
              </div>

              {current && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const fd = new FormData(e.currentTarget)
                    setDay(current.date, fd.get('kind') as DayKind, String(fd.get('label')))
                  }}
                  className="mt-4 flex flex-wrap items-center gap-2 rounded bg-gray-50 p-3"
                >
                  <b className="text-sm">{current.date}</b>
                  <select name="kind" defaultValue={current.kind} className={INPUT}>
                    {(Object.keys(KIND_LABEL) as DayKind[]).map((k) => (
                      <option key={k} value={k}>{KIND_LABEL[k]}</option>
                    ))}
                  </select>
                  <input
                    name="label"
                    defaultValue={current.label}
                    placeholder="명칭 (예: 학교장재량휴업일)"
                    className={INPUT}
                  />
                  <button type="submit" disabled={busy} className={BTN}>변경</button>
                </form>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  )
}
```

- [ ] **Step 2: 커밋**

```bash
git add src/pages/SetupCalendar.tsx
git commit -m "feat: 학사일정 화면 + 수업일수 자동 집계"
```

---

## Task 13: 시간배당 화면

**Files:**
- Create: `src/pages/SetupHours.tsx`

- [ ] **Step 1: 화면 작성**

`src/pages/SetupHours.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { useStore } from '@/storage/StoreContext'
import { paths, type HoursData, type SettingData } from '@/storage/types'
import { calcDiffRow, type AllocationRow } from '@/core/hour-diff'
import { subjectsForGrade } from '@/core/subjects'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

interface Row extends AllocationRow {
  subjectCode: string
  term1Hours: number | null
}

export function SetupHours() {
  const store = useStore()
  const year = currentSchoolYear()
  const [grade, setGrade] = useState(6)
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      store.load<SettingData>(paths.setting(year)),
      store.load<HoursData>(paths.hours(year)),
    ])
      .then(([setting, hours]) => {
        const g = setting?.grade ?? 6
        setGrade(g)
        const saved = new Map(hours?.rows.map((r) => [r.subjectCode, r]) ?? [])
        setRows(
          subjectsForGrade(g).map((s) => ({
            subjectCode: s.code,
            subject: s.name,
            standard: saved.get(s.code)?.standardHours ?? 0,
            planned: saved.get(s.code)?.plannedHours ?? 0,
            term1Hours: saved.get(s.code)?.term1Hours ?? null,
          })),
        )
      })
      .finally(() => setLoading(false))
  }, [store, year])

  const { rows: computed, total } = calcDiffRow(rows)

  function update(code: string, field: 'standard' | 'planned', value: number) {
    setRows((prev) =>
      prev.map((r) => (r.subjectCode === code ? { ...r, [field]: value } : r)),
    )
  }

  async function save() {
    setBusy(true)
    setMessage('')
    try {
      const payload: HoursData = {
        grade,
        rows: rows.map((r) => ({
          subjectCode: r.subjectCode,
          standardHours: r.standard,
          plannedHours: r.planned,
          term1Hours: r.term1Hours,
        })),
      }
      await store.save(paths.hours(year), payload, `${year} ${grade}학년 시간배당`)
      setMessage('저장했습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Nav title="교육과정 관리" />
      <main className="mx-auto max-w-6xl p-8">
        <h1 className="mb-1 text-xl font-bold">교육과정 시간배당</h1>
        <p className="mb-6 text-sm text-gray-500">
          {year}학년도 {grade}학년 · 증감시수와 증감비율은 자동 계산됩니다.
        </p>

        {loading ? (
          <p className="text-gray-500">불러오는 중…</p>
        ) : (
          <>
            <div className="overflow-auto border border-gray-400">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-blue-100">
                    <th className="border border-gray-400 px-2 py-1 text-left">구분 - 과목</th>
                    {computed.map((r) => (
                      <th
                        key={r.subjectCode}
                        className="border border-gray-400 px-2 py-1 font-normal"
                      >
                        {r.subject}
                      </th>
                    ))}
                    <th className="border border-gray-400 bg-yellow-100 px-2 py-1">총계</th>
                  </tr>
                </thead>
                <tbody>
                  {(['standard', 'planned'] as const).map((field) => (
                    <tr key={field}>
                      <td className="border border-gray-400 bg-blue-50 px-2 py-1">
                        {field === 'standard' ? '기준시수' : '편성시수'}
                      </td>
                      {rows.map((r) => (
                        <td key={r.subjectCode} className="border border-gray-400 p-0">
                          <input
                            type="number"
                            value={r[field]}
                            onChange={(e) =>
                              update(r.subjectCode, field, Number(e.target.value) || 0)
                            }
                            className="w-full px-1 py-1 text-center
                                       focus:bg-yellow-50 focus:outline-none"
                          />
                        </td>
                      ))}
                      <td className="border border-gray-400 bg-yellow-100 px-2 py-1
                                     text-center font-bold">
                        {field === 'standard' ? total.standard : total.planned}
                      </td>
                    </tr>
                  ))}

                  <tr>
                    <td className="border border-gray-400 bg-blue-50 px-2 py-1">증감시수</td>
                    {computed.map((r) => (
                      <td
                        key={r.subjectCode}
                        className={`border border-gray-400 px-2 py-1 text-center font-semibold ${
                          r.diff < 0
                            ? 'text-blue-700'
                            : r.diff > 0
                              ? 'text-red-600'
                              : 'text-gray-400'
                        }`}
                      >
                        {r.diff}
                      </td>
                    ))}
                    <td className="border border-gray-400 bg-yellow-100 px-2 py-1
                                   text-center font-bold">
                      {total.diff}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-400 bg-blue-50 px-2 py-1">증감비율</td>
                    {computed.map((r) => (
                      <td
                        key={r.subjectCode}
                        className="border border-gray-400 px-2 py-1 text-center text-gray-500"
                      >
                        {r.rate}%
                      </td>
                    ))}
                    <td className="border border-gray-400 bg-yellow-100 px-2 py-1 text-center">
                      {total.rate}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button
                onClick={save}
                disabled={busy}
                className="rounded bg-teal-600 px-6 py-2 text-white
                           hover:bg-teal-700 disabled:opacity-50"
              >
                {busy ? '저장 중…' : '저장'}
              </button>
              {message && <span className="text-sm text-gray-700">{message}</span>}
            </div>
          </>
        )}
      </main>
    </>
  )
}
```

`AllocationRow`는 `subject`, `standard`, `planned`를 요구한다.
`Row`가 이를 확장하므로 `calcDiffRow(rows)`에 그대로 넘길 수 있고,
반환된 `computed` 항목은 `subjectCode`까지 함께 지닌다.

- [ ] **Step 2: 커밋**

```bash
git add src/pages/SetupHours.tsx
git commit -m "feat: 시간배당 화면 (증감 실시간 계산)"
```

---

## Task 14: 학기 배분 화면

**Files:**
- Create: `src/pages/SetupSplit.tsx`

- [ ] **Step 1: 화면 작성**

`src/pages/SetupSplit.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { useStore } from '@/storage/StoreContext'
import { paths, type CalendarData, type HoursData } from '@/storage/types'
import { splitByTerm } from '@/core/term-split'
import { countSchoolDays } from '@/core/school-days'
import { subjectByCode } from '@/core/subjects'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

export function SetupSplit() {
  const store = useStore()
  const year = currentSchoolYear()
  const [hours, setHours] = useState<HoursData | null>(null)
  const [days1, setDays1] = useState(0)
  const [days2, setDays2] = useState(0)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      store.load<HoursData>(paths.hours(year)),
      store.load<CalendarData>(paths.calendar(year)),
    ])
      .then(([h, c]) => {
        setHours(h)
        if (!c) return
        for (const t of c.terms) {
          const n = t.startDate ? countSchoolDays(c.days, t.startDate, t.endDate) : 0
          if (t.semester === 1) setDays1(n)
          else setDays2(n)
        }
      })
      .finally(() => setLoading(false))
  }, [store, year])

  async function setTerm1(subjectCode: string, value: number | null) {
    if (!hours) return
    const next: HoursData = {
      ...hours,
      rows: hours.rows.map((r) =>
        r.subjectCode === subjectCode ? { ...r, term1Hours: value } : r,
      ),
    }
    setHours(next)
    setBusy(true)
    try {
      const name = subjectByCode(subjectCode)?.name ?? subjectCode
      await store.save(paths.hours(year), next, `${name} 1학기 시수 조정`)
      setMessage('저장했습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  const ratio = days1 + days2 > 0 ? Math.round((days1 / (days1 + days2)) * 100) : 50

  const computed = (hours?.rows ?? []).map((r) => {
    const auto = splitByTerm(r.plannedHours, { days1, days2 }).term1
    const term1 = r.term1Hours ?? auto
    return {
      subjectCode: r.subjectCode,
      subject: subjectByCode(r.subjectCode)?.name ?? r.subjectCode,
      planned: r.plannedHours,
      auto,
      term1,
      term2: r.plannedHours - term1,
      manual: r.term1Hours !== null,
    }
  })

  const sum1 = computed.reduce((s, r) => s + r.term1, 0)
  const sum2 = computed.reduce((s, r) => s + r.term2, 0)

  return (
    <>
      <Nav title="교육과정 관리" />
      <main className="mx-auto max-w-3xl p-8">
        <h1 className="mb-1 text-xl font-bold">학기별 시수 배분</h1>
        <p className="mb-4 text-sm text-gray-500">
          수업일수 비례로 자동 계산합니다. 값을 직접 고치면 그 값이 우선합니다.
          {message && <span className="ml-3 text-teal-700">{message}</span>}
        </p>

        {loading ? (
          <p className="text-gray-500">불러오는 중…</p>
        ) : !hours ? (
          <p className="rounded border border-amber-400 bg-amber-50 p-4 text-sm">
            시간배당을 먼저 입력하세요.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm">
              수업일수 <b>1학기 {days1}일 / 2학기 {days2}일</b> · 비례{' '}
              <b>{ratio} : {100 - ratio}</b>
            </p>

            <div className="overflow-auto border border-gray-400">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-blue-100">
                    <th className="border border-gray-400 px-2 py-1 text-left">과목</th>
                    <th className="border border-gray-400 px-2 py-1">연간</th>
                    <th className="border border-gray-400 px-2 py-1">1학기</th>
                    <th className="border border-gray-400 px-2 py-1">2학기</th>
                    <th className="border border-gray-400 px-2 py-1 font-normal text-gray-500">
                      자동계산
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {computed.map((r) => (
                    <tr key={r.subjectCode} className="odd:bg-white even:bg-gray-50">
                      <td className="border border-gray-400 px-2 py-1">{r.subject}</td>
                      <td className="border border-gray-400 px-2 py-1 text-center">
                        {r.planned}
                      </td>
                      <td className="border border-gray-400 p-0">
                        <input
                          type="number"
                          key={`${r.subjectCode}-${r.term1}`}
                          defaultValue={r.term1}
                          disabled={busy}
                          onBlur={(e) => {
                            const v = Number(e.target.value) || 0
                            if (v === r.term1) return
                            void setTerm1(r.subjectCode, v === r.auto ? null : v)
                          }}
                          className={`w-full px-1 py-1 text-center
                                      focus:bg-yellow-50 focus:outline-none ${
                                        r.manual ? 'font-semibold text-red-600' : ''
                                      }`}
                        />
                      </td>
                      <td className="border border-gray-400 px-2 py-1 text-center">
                        {r.term2}
                      </td>
                      <td className="border border-gray-400 px-2 py-1 text-center text-gray-400">
                        {r.auto}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-yellow-100 font-bold">
                    <td className="border border-gray-400 px-2 py-1">본교기준</td>
                    <td className="border border-gray-400 px-2 py-1 text-center">
                      {sum1 + sum2}
                    </td>
                    <td className="border border-gray-400 px-2 py-1 text-center">{sum1}</td>
                    <td className="border border-gray-400 px-2 py-1 text-center">{sum2}</td>
                    <td className="border border-gray-400" />
                  </tr>
                </tfoot>
              </table>
            </div>

            <p className="mt-3 text-sm text-gray-500">
              빨간 숫자는 자동계산을 덮어쓴 값입니다.
              자동계산값과 같게 입력하면 자동으로 되돌아갑니다.
            </p>
          </>
        )}
      </main>
    </>
  )
}
```

- [ ] **Step 2: 커밋**

```bash
git add src/pages/SetupSplit.tsx
git commit -m "feat: 학기별 시수 배분 화면"
```

---

## Task 15: 검인정 교과서 화면

**Files:**
- Create: `src/pages/SetupTextbook.tsx`

- [ ] **Step 1: 화면 작성**

`src/pages/SetupTextbook.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { useStore } from '@/storage/StoreContext'
import { paths, type SettingData, type TextbookData } from '@/storage/types'
import { CERTIFIED_CODES, subjectsForGrade } from '@/core/subjects'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

/** 초등 검인정 주요 출판사 */
const PUBLISHERS = [
  '아이스크림', '천재교육', '천재교과서', '비상교육', '미래엔',
  '동아출판', '지학사', 'YBM', '대교', '금성출판사', '교학사',
]

export function SetupTextbook() {
  const store = useStore()
  const year = currentSchoolYear()
  const [grade, setGrade] = useState(6)
  const [rows, setRows] = useState<{ subjectCode: string; subject: string; publisher: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    Promise.all([
      store.load<SettingData>(paths.setting(year)),
      store.load<TextbookData>(paths.textbook(year)),
    ])
      .then(([setting, textbook]) => {
        const g = setting?.grade ?? 6
        setGrade(g)
        const saved = new Map(textbook?.rows.map((r) => [r.subjectCode, r.publisher]) ?? [])
        setRows(
          subjectsForGrade(g)
            .filter((s) => CERTIFIED_CODES.includes(s.code))
            .map((s) => ({
              subjectCode: s.code,
              subject: s.name,
              publisher: saved.get(s.code) ?? '',
            })),
        )
      })
      .finally(() => setLoading(false))
  }, [store, year])

  async function setPublisher(subjectCode: string, publisher: string) {
    const next = rows.map((r) => (r.subjectCode === subjectCode ? { ...r, publisher } : r))
    setRows(next)
    setBusy(true)
    try {
      const payload: TextbookData = {
        grade,
        rows: next.map((r) => ({ subjectCode: r.subjectCode, publisher: r.publisher })),
      }
      await store.save(paths.textbook(year), payload, `${year} ${grade}학년 교과서 선택`)
      setMessage('저장했습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '저장하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Nav title="교육과정 관리" />
      <main className="mx-auto max-w-xl p-8">
        <h1 className="mb-1 text-xl font-bold">검인정 교과서 선택</h1>
        <p className="mb-6 text-sm text-gray-500">
          {year}학년도 {grade}학년 · 진도표 자동 채움의 기준이 됩니다.
          {message && <span className="ml-3 text-teal-700">{message}</span>}
        </p>

        {loading ? (
          <p className="text-gray-500">불러오는 중…</p>
        ) : (
          <div className="space-y-2 rounded border border-gray-300 p-4">
            {rows.map((r) => (
              <div key={r.subjectCode} className="grid grid-cols-[5rem_1fr] items-center gap-3">
                <label className="text-sm text-gray-700">{r.subject}</label>
                <select
                  value={r.publisher}
                  disabled={busy}
                  onChange={(e) => void setPublisher(r.subjectCode, e.target.value)}
                  className="rounded border border-gray-300 px-2 py-1 text-sm"
                >
                  <option value="">— 선택 —</option>
                  {PUBLISHERS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            ))}
            <p className="pt-2 text-sm text-gray-500">선택 즉시 저장됩니다.</p>
          </div>
        )}
      </main>
    </>
  )
}
```

- [ ] **Step 2: 전체 빌드 확인**

Run: `npm run build`
Expected: 타입 오류 없이 빌드 성공

Run: `npm test`
Expected: PASS — 7 test files, 49 passed

- [ ] **Step 3: 커밋**

```bash
git add src/pages/SetupTextbook.tsx
git commit -m "feat: 검인정 교과서 선택 화면"
```

---

## Task 16: 엑셀 반입 (학사일정)

원본 프로그램에서 내보낸 학사일정을 반입한다. 매년 새 학년도 시작 때 재사용된다.

**Files:**
- Create: `src/lib/excel.ts`
- Modify: `src/pages/SetupCalendar.tsx`
- Test: `tests/lib/excel.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/lib/excel.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { parseCalendarRows } from '@/lib/excel'

describe('parseCalendarRows', () => {
  it('날짜와 구분을 읽는다', () => {
    expect(
      parseCalendarRows([
        { 날짜: '2026-03-02', 구분: '수업일', 명칭: '' },
        { 날짜: '2026-03-03', 구분: '공휴일', 명칭: '삼일절' },
      ]),
    ).toEqual([
      { date: '2026-03-02', kind: 'class', label: '' },
      { date: '2026-03-03', kind: 'holiday', label: '삼일절' },
    ])
  })

  it('날짜 구분자가 점이어도 읽는다', () => {
    expect(parseCalendarRows([{ 날짜: '2026.03.02', 구분: '수업일' }])[0].date)
      .toBe('2026-03-02')
  })

  it('한 자리 월/일도 0을 채운다', () => {
    expect(parseCalendarRows([{ 날짜: '2026.3.2', 구분: '수업일' }])[0].date)
      .toBe('2026-03-02')
  })

  it('알 수 없는 구분은 휴업일로 본다', () => {
    expect(parseCalendarRows([{ 날짜: '2026-05-04', 구분: '재량휴업' }])[0].kind)
      .toBe('closed')
  })

  it('날짜가 없는 행은 버린다', () => {
    expect(parseCalendarRows([{ 날짜: '', 구분: '수업일' }, { 구분: '수업일' }]))
      .toEqual([])
  })

  it('중복 날짜는 뒤엣것을 남긴다', () => {
    const result = parseCalendarRows([
      { 날짜: '2026-03-02', 구분: '수업일' },
      { 날짜: '2026-03-02', 구분: '공휴일', 명칭: '수정' },
    ])
    expect(result).toHaveLength(1)
    expect(result[0].kind).toBe('holiday')
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/lib/excel.test.ts`
Expected: FAIL — `Failed to resolve import "@/lib/excel"`

- [ ] **Step 3: 최소 구현**

`src/lib/excel.ts`:

```typescript
import type { DayKind } from '@/core/school-days'

export interface ParsedDay {
  date: string
  kind: DayKind
  label: string
}

const KIND_MAP: Record<string, DayKind> = {
  수업일: 'class',
  공휴일: 'holiday',
  휴업일: 'closed',
  방학: 'vacation',
}

/** `2026.3.2`, `2026-03-02`, `2026/3/2`를 모두 `2026-03-02`로 만든다 */
function normalizeDate(raw: unknown): string | null {
  const s = String(raw ?? '').trim()
  const m = s.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/)
  if (!m) return null
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

/**
 * 엑셀 시트를 파싱한다. 헤더는 `날짜`, `구분`, `명칭`을 기대한다.
 * 알 수 없는 구분은 휴업일로 본다 (수업일로 잘못 세는 것보다 안전하다).
 */
export function parseCalendarRows(rows: Record<string, unknown>[]): ParsedDay[] {
  const byDate = new Map<string, ParsedDay>()

  for (const row of rows) {
    const date = normalizeDate(row['날짜'])
    if (!date) continue

    byDate.set(date, {
      date,
      kind: KIND_MAP[String(row['구분'] ?? '').trim()] ?? 'closed',
      label: String(row['명칭'] ?? '').trim(),
    })
  }

  return [...byDate.values()]
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/lib/excel.test.ts`
Expected: PASS — 6 passed

- [ ] **Step 5: 화면에 반입 기능 추가**

`src/pages/SetupCalendar.tsx` 상단 import에 추가:

```typescript
import * as XLSX from 'xlsx'
import { parseCalendarRows } from '@/lib/excel'
```

`setDay` 함수 바로 아래에 추가:

```typescript
  async function importFile(file: File) {
    const buffer = await file.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: 'array' })
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const parsed = parseCalendarRows(
      XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet),
    )

    if (parsed.length === 0) {
      setMessage('읽을 수 있는 행이 없습니다. 헤더가 날짜 / 구분 / 명칭인지 확인하세요.')
      return
    }

    // 같은 날짜는 반입한 값이 이긴다
    const imported = new Map(parsed.map((p) => [p.date, p]))
    const kept = data.days.filter((d) => !imported.has(d.date))

    void persist(
      { ...data, days: [...kept, ...parsed] },
      `${year} 학사일정 ${parsed.length}일 반입`,
    )
  }
```

"평일 일괄 채우기" `<section>` 바로 앞에 다음 섹션을 추가:

```tsx
            <section className="rounded border border-gray-300 p-4">
              <h2 className="mb-3 font-semibold">엑셀에서 반입</h2>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void importFile(file)
                  e.target.value = ''
                }}
                className="text-sm"
              />
              <p className="mt-2 text-sm text-gray-500">
                첫 시트의 <b>날짜 / 구분 / 명칭</b> 열을 읽습니다.
                구분은 수업일 · 공휴일 · 휴업일 · 방학 중 하나입니다.
                같은 날짜가 이미 있으면 반입한 값으로 바뀝니다.
              </p>
            </section>
```

- [ ] **Step 6: 전체 확인**

Run: `npm test`
Expected: PASS — 8 test files, 55 passed

Run: `npm run build`
Expected: 빌드 성공

- [ ] **Step 7: 커밋**

```bash
git add src/lib/excel.ts src/pages/SetupCalendar.tsx tests/lib/excel.test.ts
git commit -m "feat: 학사일정 엑셀 반입"
```

---

## Task 17: GitHub Pages 배포

**Files:**
- Create: `.github/workflows/deploy.yml`

- [ ] **Step 1: 워크플로 작성**

`.github/workflows/deploy.yml`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
        env:
          GITHUB_PAGES: 'true'
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 2: 저장소 두 개 준비**

GitHub에서:

1. **앱 저장소** — 공개. 이름을 `curriculum-web`으로 한다
   (`vite.config.ts`의 `base` 값과 같아야 한다)
2. **데이터 저장소** — 비공개. 이름은 `curriculum-data`

- [ ] **Step 3: 앱 저장소에 올리기**

```bash
git remote add origin https://github.com/<사용자명>/curriculum-web.git
git branch -M main
git push -u origin main
```

- [ ] **Step 4: Pages 활성화**

앱 저장소 → Settings → Pages → Source를 **GitHub Actions**로 바꾼다.

- [ ] **Step 5: 배포 확인**

Actions 탭에서 워크플로가 통과하는지 본다.
Expected: `https://<사용자명>.github.io/curriculum-web/` 에서 연결 화면이 뜬다

- [ ] **Step 6: 토큰 발급 후 실제 사용 확인**

연결 화면의 "토큰 만드는 법"을 따라 fine-grained PAT을 발급한다.
Repository access는 `curriculum-data` 하나만, Permissions는 Contents: Read and write만 준다.

Expected: 연결 후 대시보드가 뜨고, 설정을 저장하면
`curriculum-data` 저장소에 `2026/setting.json`이 커밋으로 나타난다

- [ ] **Step 7: 커밋**

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: GitHub Pages 배포"
git push
```

---

## Task 18: 주당시수 환산

시간배당(연간시수)과 기본시간표(주당시수)를 잇는 다리다.
1단계 기본시간표에서 쓰고, 전담 프로그램에 넘길 엑셀에도 쓴다.

원본 스크린샷 두 장으로 검증한다 — 시간배당의 6학년 편성시수를 환산하면
기본시간표 하단의 주당시간 집계와 일치해야 한다.

**Files:**
- Create: `src/core/weekly-hours.ts`
- Test: `tests/core/weekly-hours.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/core/weekly-hours.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { toWeeklyHours, STANDARD_WEEKS } from '@/core/weekly-hours'

describe('toWeeklyHours', () => {
  it('기준 주수는 34주다', () => {
    expect(STANDARD_WEEKS).toBe(34)
  })

  it('나누어떨어지면 그대로다', () => {
    expect(toWeeklyHours(102)).toBe(3)
    expect(toWeeklyHours(68)).toBe(2)
    expect(toWeeklyHours(34)).toBe(1)
  })

  it('반올림한다', () => {
    // 196/34 = 5.76 -> 6
    expect(toWeeklyHours(196)).toBe(6)
    // 132/34 = 3.88 -> 4
    expect(toWeeklyHours(132)).toBe(4)
    // 98/34 = 2.88 -> 3
    expect(toWeeklyHours(98)).toBe(3)
    // 32/34 = 0.94 -> 1
    expect(toWeeklyHours(32)).toBe(1)
  })

  it('0이면 0이다', () => {
    expect(toWeeklyHours(0)).toBe(0)
  })

  it('2026학년도 6학년 기본시간표의 주당시간을 재현한다', () => {
    // 시간배당 편성시수 -> 기본시간표 하단 집계행
    const planned = [196, 98, 32, 132, 102, 64, 102, 68, 68, 102]
    expect(planned.map((h) => toWeeklyHours(h))).toEqual([6, 3, 1, 4, 3, 2, 3, 2, 2, 3])
    // 원본 기본시간표 화면의 주당시간 합계는 29시간이다
    expect(planned.map((h) => toWeeklyHours(h)).reduce((a, b) => a + b, 0)).toBe(29)
  })

  it('주수를 바꿀 수 있다', () => {
    expect(toWeeklyHours(190, 38)).toBe(5)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/core/weekly-hours.test.ts`
Expected: FAIL — `Failed to resolve import "@/core/weekly-hours"`

- [ ] **Step 3: 최소 구현**

`src/core/weekly-hours.ts`:

```typescript
/**
 * 국가 교육과정의 표준 수업 주수.
 * 실제 수업주수(190일 = 38주)와 다르다. 시수 기준은 34주로 잡고,
 * 남는 주는 행사·평가 등이 흡수한다.
 */
export const STANDARD_WEEKS = 34

/** 연간시수를 주당시수로 환산한다. 기본시간표에 배치할 칸 수가 된다. */
export function toWeeklyHours(annualHours: number, weeks = STANDARD_WEEKS): number {
  if (weeks <= 0) return 0
  return Math.round(annualHours / weeks)
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/core/weekly-hours.test.ts`
Expected: PASS — 6 passed

- [ ] **Step 5: 커밋**

```bash
git add src/core/weekly-hours.ts tests/core/weekly-hours.test.ts
git commit -m "feat: 연간시수 -> 주당시수 환산"
```

---

## Task 19: localStorage 저장 구현체

공유용이다. 다른 교사에게 오프라인 단일 HTML을 건넬 때 이 구현체가 쓰인다.
GitHub 계정도 토큰도 필요 없다.

**Files:**
- Create: `src/storage/local.ts`
- Modify: `src/storage/StoreContext.tsx`, `src/pages/Connect.tsx`
- Test: `tests/storage/local.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/storage/local.test.ts`:

```typescript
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
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/storage/local.test.ts`
Expected: FAIL — `Failed to resolve import "@/storage/local"`

- [ ] **Step 3: 최소 구현**

`src/storage/local.ts`:

```typescript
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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/storage/local.test.ts`
Expected: PASS — 6 passed

- [ ] **Step 5: 컨텍스트가 두 구현체를 고르게 한다**

`src/storage/StoreContext.tsx` 상단 import에 추가:

```typescript
import { LocalStore } from './local'
```

`readConfig` 함수 아래에 추가:

```typescript
const MODE_KEY = 'curriculum.mode'
export type StoreMode = 'github' | 'local'

function readMode(): StoreMode | null {
  const v = localStorage.getItem(MODE_KEY)
  return v === 'github' || v === 'local' ? v : null
}
```

`Ctx` 인터페이스를 다음으로 교체:

```typescript
interface Ctx {
  store: Store | null
  mode: StoreMode | null
  config: GitHubConfig | null
  connectGitHub: (config: GitHubConfig) => void
  useLocal: () => void
  disconnect: () => void
}
```

`StoreProvider` 본문을 다음으로 교체:

```tsx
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
        localStorage.setItem(STORAGE_KEY, JSON.stringify(c))
        localStorage.setItem(MODE_KEY, 'github')
        setConfig(c)
        setMode('github')
      },
      useLocal: () => {
        localStorage.setItem(MODE_KEY, 'local')
        setMode('local')
      },
      disconnect: () => {
        localStorage.removeItem(STORAGE_KEY)
        localStorage.removeItem(MODE_KEY)
        setConfig(null)
        setMode(null)
      },
    }
  }, [config, mode])

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}
```

- [ ] **Step 6: 연결 화면에 선택지 추가**

`src/pages/Connect.tsx`에서 `const { connect } = useStoreCtx()`를 다음으로 바꾼다:

```typescript
  const { connectGitHub, useLocal } = useStoreCtx()
```

`submit` 안의 `connect({ owner, repo, token })`를
`connectGitHub({ owner, repo, token })`로 바꾼다.

`<details>` 바로 앞에 다음을 추가:

```tsx
        <div className="mt-6 border-t border-gray-200 pt-4">
          <p className="text-sm text-gray-600">
            GitHub 없이 <b>이 기기에만</b> 저장할 수도 있습니다.
            다른 기기에서는 볼 수 없고, 백업은 엑셀 내보내기로 합니다.
          </p>
          <button
            type="button"
            onClick={useLocal}
            className="mt-2 w-full rounded border border-gray-300 py-2 text-sm
                       text-gray-700 hover:bg-gray-50"
          >
            이 기기에만 저장하고 시작
          </button>
        </div>
```

- [ ] **Step 7: 커밋**

```bash
git add src/storage/local.ts src/storage/StoreContext.tsx src/pages/Connect.tsx tests/storage/local.test.ts
git commit -m "feat: localStorage 저장 구현체 + 저장 방식 선택"
```

---

## Task 20: 엑셀 전체 백업 · 복원

두 저장 방식 모두의 이식 포맷이자 백업이다. 전담 시간표 프로그램이 쓰는 방식과 같다.
전담 프로그램으로 넘길 과목설정 내보내기도 여기에 함께 둔다.

**Files:**
- Create: `src/lib/backup.ts`, `src/pages/Backup.tsx`
- Modify: `src/App.tsx`, `src/components/Nav.tsx`
- Test: `tests/lib/backup.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/lib/backup.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { toSheets, fromSheets, type Snapshot } from '@/lib/backup'

const SNAPSHOT: Snapshot = {
  year: 2026,
  setting: {
    schoolName: '별빛초등학교',
    region: '샘플',
    grade: 6,
    classNo: 7,
    teacherName: '김지구',
  },
  calendar: {
    terms: [
      { semester: 1, startDate: '2026-03-02', endDate: '2026-07-24' },
      { semester: 2, startDate: '2026-08-19', endDate: '2026-12-31' },
    ],
    days: [
      { date: '2026-03-02', kind: 'class', label: '' },
      { date: '2026-05-05', kind: 'holiday', label: '어린이날' },
    ],
  },
  hours: {
    grade: 6,
    rows: [
      { subjectCode: 'kor', standardHours: 204, plannedHours: 196, term1Hours: null },
      { subjectCode: 'cre', standardHours: 102, plannedHours: 92, term1Hours: 48 },
    ],
  },
  textbook: {
    grade: 6,
    rows: [{ subjectCode: 'sci', publisher: '아이스크림' }],
  },
}

describe('toSheets / fromSheets', () => {
  it('전체를 왕복시킨다', () => {
    expect(fromSheets(toSheets(SNAPSHOT))).toEqual(SNAPSHOT)
  })

  it('시트 이름이 한글이다', () => {
    expect(Object.keys(toSheets(SNAPSHOT)).sort()).toEqual(
      ['교과서', '설정', '시간배당', '학기', '학사일정'].sort(),
    )
  })

  it('첫 행은 헤더다', () => {
    expect(toSheets(SNAPSHOT)['시간배당'][0]).toEqual([
      '과목코드', '기준시수', '편성시수', '1학기시수',
    ])
  })

  it('수동 조정하지 않은 1학기시수는 빈 칸이다', () => {
    const rows = toSheets(SNAPSHOT)['시간배당']
    expect(rows[1]).toEqual(['kor', 204, 196, ''])
    expect(rows[2]).toEqual(['cre', 102, 92, 48])
  })

  it('비어 있는 스냅샷도 왕복시킨다', () => {
    const empty: Snapshot = {
      year: 2026, setting: null, calendar: null, hours: null, textbook: null,
    }
    expect(fromSheets(toSheets(empty))).toEqual(empty)
  })

  it('모르는 시트는 무시한다', () => {
    const sheets = toSheets(SNAPSHOT)
    sheets['알수없는시트'] = [['a'], ['b']]
    expect(fromSheets(sheets)).toEqual(SNAPSHOT)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/lib/backup.test.ts`
Expected: FAIL — `Failed to resolve import "@/lib/backup"`

- [ ] **Step 3: 최소 구현**

`src/lib/backup.ts`:

```typescript
import type { DayKind } from '@/core/school-days'
import type {
  CalendarData, HoursData, SettingData, TextbookData,
} from '@/storage/types'

export interface Snapshot {
  year: number
  setting: SettingData | null
  calendar: CalendarData | null
  hours: HoursData | null
  textbook: TextbookData | null
}

export type Sheets = Record<string, unknown[][]>

const S = (v: unknown) => String(v ?? '').trim()
const N = (v: unknown) => Number(v) || 0

export function toSheets(snap: Snapshot): Sheets {
  return {
    설정: [
      ['항목', '값'],
      ['학년도', snap.year],
      ['학교명', snap.setting?.schoolName ?? ''],
      ['지역', snap.setting?.region ?? ''],
      ['학년', snap.setting?.grade ?? ''],
      ['반', snap.setting?.classNo ?? ''],
      ['담임교사', snap.setting?.teacherName ?? ''],
    ],
    학기: [
      ['학기', '시작일', '종료일'],
      ...(snap.calendar?.terms ?? []).map((t) => [t.semester, t.startDate, t.endDate]),
    ],
    학사일정: [
      ['날짜', '구분', '명칭'],
      ...(snap.calendar?.days ?? []).map((d) => [d.date, d.kind, d.label]),
    ],
    시간배당: [
      ['과목코드', '기준시수', '편성시수', '1학기시수'],
      ...(snap.hours?.rows ?? []).map((r) => [
        r.subjectCode, r.standardHours, r.plannedHours, r.term1Hours ?? '',
      ]),
    ],
    교과서: [
      ['과목코드', '출판사'],
      ...(snap.textbook?.rows ?? []).map((r) => [r.subjectCode, r.publisher]),
    ],
  }
}

export function fromSheets(sheets: Sheets): Snapshot {
  const body = (name: string) => (sheets[name] ?? []).slice(1)

  const settingMap = new Map(body('설정').map((r) => [S(r[0]), r[1]]))
  const year = N(settingMap.get('학년도'))
  const grade = N(settingMap.get('학년'))

  const schoolName = S(settingMap.get('학교명'))
  const setting: SettingData | null = schoolName
    ? {
        schoolName,
        region: S(settingMap.get('지역')),
        grade,
        classNo: N(settingMap.get('반')),
        teacherName: S(settingMap.get('담임교사')),
      }
    : null

  const terms = body('학기').map((r) => ({
    semester: N(r[0]) as 1 | 2,
    startDate: S(r[1]),
    endDate: S(r[2]),
  }))
  const days = body('학사일정').map((r) => ({
    date: S(r[0]),
    kind: S(r[1]) as DayKind,
    label: S(r[2]),
  }))
  const calendar: CalendarData | null =
    terms.length > 0 || days.length > 0 ? { terms, days } : null

  const hourRows = body('시간배당').map((r) => ({
    subjectCode: S(r[0]),
    standardHours: N(r[1]),
    plannedHours: N(r[2]),
    term1Hours: S(r[3]) === '' ? null : N(r[3]),
  }))
  const hours: HoursData | null =
    hourRows.length > 0 ? { grade, rows: hourRows } : null

  const bookRows = body('교과서').map((r) => ({
    subjectCode: S(r[0]),
    publisher: S(r[1]),
  }))
  const textbook: TextbookData | null =
    bookRows.length > 0 ? { grade, rows: bookRows } : null

  return { year, setting, calendar, hours, textbook }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/lib/backup.test.ts`
Expected: PASS — 6 passed

- [ ] **Step 5: 백업 화면 작성**

`src/pages/Backup.tsx`:

```tsx
import { useState } from 'react'
import * as XLSX from 'xlsx'
import { useStore } from '@/storage/StoreContext'
import {
  paths,
  type CalendarData, type HoursData, type SettingData, type TextbookData,
} from '@/storage/types'
import { toSheets, fromSheets, type Sheets, type Snapshot } from '@/lib/backup'
import { toWeeklyHours } from '@/core/weekly-hours'
import { subjectByCode } from '@/core/subjects'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

const BTN = 'rounded bg-teal-600 px-5 py-2 text-white hover:bg-teal-700 disabled:opacity-50'

function writeWorkbook(sheets: Sheets, filename: string) {
  const wb = XLSX.utils.book_new()
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name)
  }
  XLSX.writeFile(wb, filename)
}

export function Backup() {
  const store = useStore()
  const year = currentSchoolYear()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function readSnapshot(): Promise<Snapshot> {
    const [setting, calendar, hours, textbook] = await Promise.all([
      store.load<SettingData>(paths.setting(year)),
      store.load<CalendarData>(paths.calendar(year)),
      store.load<HoursData>(paths.hours(year)),
      store.load<TextbookData>(paths.textbook(year)),
    ])
    return { year, setting, calendar, hours, textbook }
  }

  async function exportAll() {
    setBusy(true)
    try {
      writeWorkbook(toSheets(await readSnapshot()), `원본 프로그램_${year}_백업.xlsx`)
      setMessage('내보냈습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '내보내지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  /** 전담 시간표 프로그램의 과목설정 시트 형식으로 내보낸다 */
  async function exportForTimetableApp() {
    setBusy(true)
    try {
      const snap = await readSnapshot()
      const grade = snap.hours?.grade ?? snap.setting?.grade ?? 0
      const rows: unknown[][] = [['ID', '학년', '과목명', '주당시수', '구분']]
      let id = 1
      for (const r of snap.hours?.rows ?? []) {
        const weekly = toWeeklyHours(r.plannedHours)
        if (weekly === 0) continue
        rows.push([
          id++, grade,
          subjectByCode(r.subjectCode)?.name ?? r.subjectCode,
          weekly, '일반',
        ])
      }
      writeWorkbook({ 과목설정: rows }, `전담프로그램_과목설정_${year}.xlsx`)
      setMessage('내보냈습니다. 전담 시간표 프로그램의 과목설정에서 불러오세요.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '내보내지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  async function importAll(file: File) {
    setBusy(true)
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
      const sheets: Sheets = {}
      for (const name of wb.SheetNames) {
        sheets[name] = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1 })
      }
      const snap = fromSheets(sheets)

      if (snap.setting) await store.save(paths.setting(year), snap.setting, '백업 복원: 설정')
      if (snap.calendar) await store.save(paths.calendar(year), snap.calendar, '백업 복원: 학사일정')
      if (snap.hours) await store.save(paths.hours(year), snap.hours, '백업 복원: 시간배당')
      if (snap.textbook) await store.save(paths.textbook(year), snap.textbook, '백업 복원: 교과서')

      setMessage('복원했습니다.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '복원하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Nav title="교육과정 관리" />
      <main className="mx-auto max-w-2xl space-y-6 p-8">
        <div>
          <h1 className="mb-1 text-xl font-bold">백업 · 복원</h1>
          <p className="text-sm text-gray-500">
            엑셀 파일 하나로 전체를 옮깁니다.
            {message && <span className="ml-3 text-teal-700">{message}</span>}
          </p>
        </div>

        <section className="rounded border border-gray-300 p-4">
          <h2 className="mb-2 font-semibold">전체 내보내기</h2>
          <p className="mb-3 text-sm text-gray-600">
            설정 · 학사일정 · 시간배당 · 교과서를 시트별로 담습니다.
          </p>
          <button onClick={exportAll} disabled={busy} className={BTN}>
            엑셀로 내보내기
          </button>
        </section>

        <section className="rounded border border-gray-300 p-4">
          <h2 className="mb-2 font-semibold">전체 복원</h2>
          <p className="mb-3 text-sm text-gray-600">
            내보낸 파일을 올리면 덮어씁니다. 되돌릴 수 없으니 먼저 내보내 두세요.
          </p>
          <input
            type="file"
            accept=".xlsx,.xls"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importAll(f)
              e.target.value = ''
            }}
            className="text-sm"
          />
        </section>

        <section className="rounded border border-gray-300 p-4">
          <h2 className="mb-2 font-semibold">전담 시간표 프로그램으로 넘기기</h2>
          <p className="mb-3 text-sm text-gray-600">
            편성시수를 주당시수로 환산해 과목설정 형식으로 내보냅니다
            (연간시수 ÷ 34주, 반올림).
          </p>
          <button onClick={exportForTimetableApp} disabled={busy} className={BTN}>
            과목설정 엑셀 내보내기
          </button>
        </section>
      </main>
    </>
  )
}
```

- [ ] **Step 6: 라우트와 네비게이션에 연결**

`src/App.tsx`의 import에 추가:

```tsx
import { Backup } from '@/pages/Backup'
```

`<Routes>` 안에 추가:

```tsx
      <Route path="/backup" element={<Backup />} />
```

`src/components/Nav.tsx`의 `ITEMS` 마지막에 추가:

```typescript
  { to: '/backup', label: '백업' },
```

- [ ] **Step 7: 전체 확인**

Run: `npm test`
Expected: PASS — 11 test files, 73 passed

Run: `npm run build`
Expected: 빌드 성공

- [ ] **Step 8: 커밋**

```bash
git add src/lib/backup.ts src/pages/Backup.tsx src/App.tsx src/components/Nav.tsx tests/lib/backup.test.ts
git commit -m "feat: 엑셀 전체 백업/복원 + 전담 프로그램 연동 내보내기"
```

---

## Task 21: 오프라인 단일 HTML 빌드

다른 교사에게 공유할 때 쓴다. 파일 하나를 건네면 더블클릭으로 실행된다.
GitHub 계정도 인터넷도 필요 없다. 전담 시간표 프로그램이 이미 쓰는 방식이다.

**Files:**
- Modify: `vite.config.ts`, `package.json`

- [ ] **Step 1: 플러그인 설치**

```bash
npm install -D vite-plugin-singlefile cross-env
```

- [ ] **Step 2: Vite 설정 교체**

`vite.config.ts` 전체를 다음으로 교체:

```typescript
/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'node:path'

// OFFLINE=1 로 빌드하면 자체 실행 가능한 단일 HTML 파일을 만든다
const offline = process.env.OFFLINE === '1'

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(offline ? [viteSingleFile()] : [])],
  // 오프라인은 file:// 상대경로, Pages는 저장소 이름이 경로에 붙는다
  base: offline ? './' : process.env.GITHUB_PAGES === 'true' ? '/curriculum-web/' : '/',
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  build: offline
    ? {
        outDir: 'dist-offline',
        assetsInlineLimit: 100_000_000,
        chunkSizeWarningLimit: 100_000_000,
        cssCodeSplit: false,
        rollupOptions: { output: { inlineDynamicImports: true } },
      }
    : undefined,
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
```

- [ ] **Step 3: 스크립트 추가**

`package.json`의 `scripts`에 추가:

```json
"build:offline": "cross-env OFFLINE=1 vite build"
```

- [ ] **Step 4: 라우터 확인**

`src/App.tsx`는 이미 `HashRouter`를 쓰므로 `file://`에서 그대로 동작한다.
`BrowserRouter`였다면 `/setup`을 `file:///C:/setup`으로 해석해 실패한다.

- [ ] **Step 5: 빌드 및 실행 확인**

Run: `npm run build:offline`
Expected: `dist-offline/index.html` 파일 하나가 생긴다

`dist-offline/index.html`을 탐색기에서 더블클릭한다.
Expected: 브라우저가 열리고 연결 화면이 뜬다.
"이 기기에만 저장하고 시작"을 누르면 설정 화면까지 정상 동작한다.

- [ ] **Step 6: 커밋**

```bash
git add vite.config.ts package.json package-lock.json
git commit -m "feat: 오프라인 단일 HTML 빌드 (공유용)"
```

---

## 0단계 완료 기준

전부 만족해야 1단계로 넘어간다.

- [ ] `npm test` 전부 통과 (11 files, 73 tests)
- [ ] `npm run build` 타입 오류 없이 성공
- [ ] GitHub Pages 주소로 접속되고, 토큰 연결 후 대시보드가 뜬다
- [ ] 학교·학년반이 저장되고 새로고침 후에도 유지된다
- [ ] 데이터 저장소에 `2026/*.json`이 **커밋으로** 쌓인다 (되돌리기가 가능하다)
- [ ] 학사일정에서 평일 일괄 채우기 후 공휴일을 지정하면 수업일수가 즉시 반영된다
- [ ] 시간배당에 6학년 실제 값을 넣으면 증감시수 합계 **-32**, 증감비율 **-3%**
- [ ] 학기배분 자동계산이 1학기 **546**(창체 47), 창체를 48로 고치면 **547 / 509 / 1056**
- [ ] 검인정 교과서 선택이 즉시 저장된다
- [ ] 엑셀 반입으로 학사일정이 들어간다
- [ ] 6학년 편성시수를 주당시수로 환산하면 `6 3 1 4 3 2 3 2 2 3`, 합계 **29시간**
- [ ] "이 기기에만 저장하고 시작"으로도 전 화면이 동작한다
- [ ] 엑셀 전체 내보내기 → 복원으로 데이터가 그대로 돌아온다
- [ ] `npm run build:offline`의 `dist-offline/index.html`을 더블클릭하면 실행된다

### 시간배당 검증용 6학년 실제 값

| 과목 | 기준 | 편성 | 증감 | 비율 |
|---|---|---|---|---|
| 국어 | 204 | 196 | -8 | -4% |
| 사회 | 102 | 98 | -4 | -4% |
| 도덕 | 34 | 32 | -2 | -6% |
| 수학 | 136 | 132 | -4 | -3% |
| 과학 | 102 | 102 | 0 | 0% |
| 실과 | 68 | 64 | -4 | -6% |
| 체육 | 102 | 102 | 0 | 0% |
| 음악 | 68 | 68 | 0 | 0% |
| 미술 | 68 | 68 | 0 | 0% |
| 영어 | 102 | 102 | 0 | 0% |
| 창의적체험활동 | 102 | 92 | -10 | -10% |
| 학교자율시간 | 0 | 0 | 0 | 0% |
| **총계** | **1088** | **1056** | **-32** | **-3%** |

## 1단계에 넘길 것

- 엔진 6개 (`expand` / `applyEvents` / `align` / `countHours` / `countAreas` / `fillProgress`)
- 기본시간표 · 행사 · 연간시간표 · 진도표 · 관련영역 · 주간학습안내 화면
- HWPX 출력
- **전담 시간표 엑셀 반입** — 전담 프로그램의 `학급별전담시간표.xlsx`를 읽어
  기본시간표의 전담 칸을 미리 채운다. 셀 형식은 `과목(교사코드)`.
  기본시간표 화면이 있어야 붙일 수 있어 1단계로 미룬다.
- **편성안 비교 (A안·B안·C안)** — 시간배당 화면에 탭으로 여러 안을 두고
  학년별 담임시수·전담 총시수를 비교한 뒤 적용한 안만 쓴다.
  전담 프로그램의 `subjectPlans` 구조와 auto-apply 동작을 그대로 따른다.
- **진도표 / 주간학습안내 출력 양식 캡처가 필요하다** — 설계 확정 전에 받아야 한다

## 전담 시간표 프로그램과의 접점

| 접점 | 방향 | 구현 위치 |
|---|---|---|
| 과목설정 (학년·과목·주당시수) | 본 앱 → 전담 프로그램 | Task 20 (완료) |
| 학급별 전담 시간표 | 전담 프로그램 → 본 앱 | 1단계 |

두 프로그램은 합치지 않는다. 전담 프로그램은 이미 동작하고 배포되어 있으며
테스트도 있다. 쓰는 시점도 다르다 — 전담 시간표는 학년 초 1회, 본 앱은 1년 내내.

## 공유 경로

| 방식 | 대상 | 준비물 |
|---|---|---|
| GitHub Pages + 토큰 | 본인 (여러 기기) | GitHub 계정, fine-grained PAT |
| 오프라인 단일 HTML | 다른 교사 | 없음. 파일 하나 전달 |

서버는 두지 않는다. 공유가 단일 HTML로 해결되므로 만들 이유가 없다.
