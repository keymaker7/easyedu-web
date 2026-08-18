# 원본 프로그램 웹 — 0단계(공통 기반) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 학년도·학사일정·시간배당·교과서를 입력하고 저장·조회할 수 있는 웹앱 기반을 만든다. 1단계(교육과정)가 올라탈 토대다.

**Architecture:** Next.js App Router 단일 프로젝트. 계산 로직은 `src/core/`에 순수 함수로 두어 DB·UI와 분리하고 Vitest로 테스트한다. 화면은 원본 프로그램 원본 배치를 따르되 리소스는 새로 만든다.

**Tech Stack:** Next.js 15 / React 19 / TypeScript / Drizzle ORM / Postgres(Neon) / Tailwind CSS v4 / Vitest / SheetJS

**설계 문서:** `docs/specs/2026-08-18-curriculum-web-design.md`

---

## 파일 구조

| 경로 | 책임 |
|---|---|
| `src/db/schema.ts` | 테이블 정의 전체 |
| `src/db/index.ts` | DB 커넥션 |
| `src/db/seed.ts` | 과목 기준 데이터 삽입 |
| `src/core/school-days.ts` | 학사일정 → 수업일수 계산 |
| `src/core/hour-diff.ts` | 기준/편성시수 → 증감시수·증감비율 |
| `src/core/term-split.ts` | 연간시수 → 학기별 배분 |
| `src/lib/auth.ts` | 단일 비밀번호 세션 |
| `src/lib/year.ts` | 현재 학년도 계산 |
| `src/lib/excel.ts` | 엑셀 파싱 |
| `src/components/Nav.tsx` | 상단 네비게이션 |
| `src/app/login/` | 로그인 |
| `src/app/page.tsx` | 대시보드 |
| `src/app/setup/` | 학교·학년반 |
| `src/app/setup/calendar/` | 학사일정·공휴일 |
| `src/app/setup/hours/` | 시간배당 |
| `src/app/setup/split/` | 학기 배분 |
| `src/app/setup/textbook/` | 검인정 교과서 |

`src/core/`는 Next.js·Drizzle을 import하지 않는다. 순수 TypeScript만 쓴다.

---

## Task 1: 프로젝트 셋업

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.env.example`

- [ ] **Step 1: Next.js 프로젝트 생성**

```bash
cd /c/curriculum-web
npx create-next-app@latest . --typescript --tailwind --app --src-dir --no-eslint --import-alias "@/*" --turbopack --yes
```

기존 `docs/`, `.git`은 유지된다.

- [ ] **Step 2: 의존성 추가**

```bash
npm install drizzle-orm postgres xlsx
npm install -D drizzle-kit vitest tsx dotenv
```

- [ ] **Step 3: Vitest 설정 작성**

`vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
```

- [ ] **Step 4: 스크립트 등록**

`package.json`의 `scripts`에 추가:

```json
"test": "vitest run",
"test:watch": "vitest",
"db:push": "drizzle-kit push",
"db:seed": "tsx src/db/seed.ts"
```

- [ ] **Step 5: 환경변수 예시 작성**

`.env.example`:

```
DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
APP_PASSWORD=change-me
SESSION_SECRET=change-me-to-a-long-random-string
```

- [ ] **Step 6: 동작 확인**

Run: `npm run dev`
Expected: `http://localhost:3000`에 Next.js 기본 페이지. Ctrl+C로 종료.

Run: `npm test`
Expected: `No test files found` (아직 테스트가 없으므로 정상)

- [ ] **Step 7: 커밋**

```bash
git add -A
git commit -m "chore: Next.js + Drizzle + Vitest 프로젝트 셋업"
```

---

## Task 2: 수업일수 계산 (core/school-days.ts)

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

## Task 3: 증감시수·증감비율 계산 (core/hour-diff.ts)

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

export interface DiffRow extends AllocationRow, Diff {}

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

export function calcDiffRow(rows: AllocationRow[]): {
  rows: DiffRow[]
  total: DiffTotal
} {
  const withDiff: DiffRow[] = rows.map((r) => ({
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

## Task 4: 학기 배분 계산 (core/term-split.ts)

연간 편성시수를 1·2학기로 나눈다. 수업일수 비례로 자동 계산하되 수동 조정을 허용한다.

`splitByTerm`은 Task 11의 화면이 바로 쓴다.
`applyOverrides`는 0단계 화면에서는 쓰지 않는다 — 화면이 행 단위로 처리하기 때문이다.
1단계에서 편성시수가 바뀌었을 때 서버가 전 과목을 한 번에 재계산하는 용도로 쓴다.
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

## Task 5: DB 스키마

**Files:**
- Create: `src/db/schema.ts`, `src/db/index.ts`, `drizzle.config.ts`

- [ ] **Step 1: 스키마 작성**

`src/db/schema.ts`:

```typescript
import {
  pgTable, serial, integer, text, date, unique,
} from 'drizzle-orm/pg-core'

/** 학년도 단위 기본 설정. 행이 학년도당 하나다. */
export const setting = pgTable('setting', {
  id: serial('id').primaryKey(),
  year: integer('year').notNull().unique(),
  schoolName: text('school_name').notNull(),
  region: text('region').notNull().default(''),
  grade: integer('grade').notNull(),
  classNo: integer('class_no').notNull(),
  teacherName: text('teacher_name').notNull().default(''),
})

/** 과목 마스터. kind로 교과/창체/학교자율을 구분한다. */
export const subject = pgTable('subject', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  /** 연간시간표 셀에 쓰는 1글자 약칭 */
  short: text('short').notNull(),
  kind: text('kind', { enum: ['교과', '창체', '학교자율'] }).notNull(),
  /** 적용 학년 하한/상한 (1-2학년 통합교과 구분용) */
  gradeFrom: integer('grade_from').notNull().default(1),
  gradeTo: integer('grade_to').notNull().default(6),
  color: text('color').notNull().default('#000000'),
  sortOrder: integer('sort_order').notNull().default(0),
})

/** 학기. 수업일수는 calendar_day에서 계산해 저장한다. */
export const term = pgTable('term', {
  id: serial('id').primaryKey(),
  year: integer('year').notNull(),
  semester: integer('semester').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  schoolDays: integer('school_days').notNull().default(0),
}, (t) => [unique().on(t.year, t.semester)])

/** 날짜별 구분. kind가 'class'인 날만 수업일로 센다. */
export const calendarDay = pgTable('calendar_day', {
  id: serial('id').primaryKey(),
  year: integer('year').notNull(),
  date: date('date').notNull(),
  kind: text('kind', {
    enum: ['class', 'holiday', 'closed', 'vacation'],
  }).notNull(),
  label: text('label').notNull().default(''),
}, (t) => [unique().on(t.year, t.date)])

/** 시간배당. 증감시수/증감비율은 저장하지 않고 계산한다. */
export const hourAllocation = pgTable('hour_allocation', {
  id: serial('id').primaryKey(),
  year: integer('year').notNull(),
  grade: integer('grade').notNull(),
  subjectId: integer('subject_id').notNull().references(() => subject.id),
  /** 국가 교육과정 기준시수 */
  standardHours: integer('standard_hours').notNull().default(0),
  /** 본교 편성시수 */
  plannedHours: integer('planned_hours').notNull().default(0),
  /** 1학기 시수. null이면 자동계산값을 쓴다 */
  term1Hours: integer('term1_hours'),
}, (t) => [unique().on(t.year, t.grade, t.subjectId)])

/** 검인정 교과서 선택 */
export const textbook = pgTable('textbook', {
  id: serial('id').primaryKey(),
  year: integer('year').notNull(),
  grade: integer('grade').notNull(),
  subjectId: integer('subject_id').notNull().references(() => subject.id),
  publisher: text('publisher').notNull().default(''),
}, (t) => [unique().on(t.year, t.grade, t.subjectId)])
```

- [ ] **Step 2: DB 커넥션 작성**

`src/db/index.ts`:

```typescript
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL이 설정되지 않았습니다')

const client = postgres(connectionString, { prepare: false })
export const db = drizzle(client, { schema })
export * from './schema'
```

- [ ] **Step 3: Drizzle 설정 작성**

`drizzle.config.ts`:

```typescript
import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
})
```

- [ ] **Step 4: DB 준비 및 스키마 반영**

https://neon.tech 에서 무료 Postgres를 만들고 연결 문자열을 받는다.

```bash
cp .env.example .env.local
```

`.env.local`의 `DATABASE_URL`을 실제 값으로 바꾼 뒤:

```bash
npx drizzle-kit push
```

Expected: `[✓] Changes applied` — 6개 테이블 생성

- [ ] **Step 5: 커밋**

```bash
git add src/db drizzle.config.ts
git commit -m "feat: DB 스키마 (설정/과목/학기/학사일정/시간배당/교과서)"
```

---

## Task 6: 과목 시드 데이터

**Files:**
- Create: `src/db/seed.ts`

- [ ] **Step 1: 시드 스크립트 작성**

`short`는 연간시간표 셀에 표시되는 1글자 약칭이다 (원본 화면 기준).

`src/db/seed.ts`:

```typescript
import 'dotenv/config'
import { db, subject } from './index'

const SUBJECTS = [
  { code: 'kor',  name: '국어',           short: '국', kind: '교과' as const,     gradeFrom: 1, gradeTo: 6, color: '#1a1a1a', sortOrder: 10 },
  { code: 'soc',  name: '사회',           short: '사', kind: '교과' as const,     gradeFrom: 3, gradeTo: 6, color: '#1a1a1a', sortOrder: 20 },
  { code: 'mor',  name: '도덕',           short: '도', kind: '교과' as const,     gradeFrom: 3, gradeTo: 6, color: '#1a1a1a', sortOrder: 30 },
  { code: 'mat',  name: '수학',           short: '수', kind: '교과' as const,     gradeFrom: 1, gradeTo: 6, color: '#1a1a1a', sortOrder: 40 },
  { code: 'sci',  name: '과학',           short: '과', kind: '교과' as const,     gradeFrom: 3, gradeTo: 6, color: '#1a1a1a', sortOrder: 50 },
  { code: 'prac', name: '실과',           short: '실', kind: '교과' as const,     gradeFrom: 5, gradeTo: 6, color: '#1a1a1a', sortOrder: 60 },
  { code: 'pe',   name: '체육',           short: '체', kind: '교과' as const,     gradeFrom: 3, gradeTo: 6, color: '#1a1a1a', sortOrder: 70 },
  { code: 'mus',  name: '음악',           short: '음', kind: '교과' as const,     gradeFrom: 3, gradeTo: 6, color: '#1a1a1a', sortOrder: 80 },
  { code: 'art',  name: '미술',           short: '미', kind: '교과' as const,     gradeFrom: 3, gradeTo: 6, color: '#1a1a1a', sortOrder: 90 },
  { code: 'eng',  name: '영어',           short: '영', kind: '교과' as const,     gradeFrom: 3, gradeTo: 6, color: '#1a1a1a', sortOrder: 100 },
  { code: 'bar',  name: '바른생활',       short: '바', kind: '교과' as const,     gradeFrom: 1, gradeTo: 2, color: '#1a1a1a', sortOrder: 110 },
  { code: 'seul', name: '슬기로운생활',   short: '슬', kind: '교과' as const,     gradeFrom: 1, gradeTo: 2, color: '#1a1a1a', sortOrder: 120 },
  { code: 'jeul', name: '즐거운생활',     short: '즐', kind: '교과' as const,     gradeFrom: 1, gradeTo: 2, color: '#1a1a1a', sortOrder: 130 },
  { code: 'cre',  name: '창의적체험활동', short: '창', kind: '창체' as const,     gradeFrom: 1, gradeTo: 6, color: '#0000cc', sortOrder: 140 },
  { code: 'auto', name: '학교자율시간',   short: '자', kind: '학교자율' as const, gradeFrom: 1, gradeTo: 6, color: '#0000cc', sortOrder: 150 },
]

async function main() {
  for (const s of SUBJECTS) {
    await db.insert(subject).values(s).onConflictDoNothing({ target: subject.code })
  }
  console.log(`과목 ${SUBJECTS.length}건 시드 완료`)
  process.exit(0)
}

main()
```

- [ ] **Step 2: 시드 실행**

Run: `npm run db:seed`
Expected: `과목 15건 시드 완료`

- [ ] **Step 3: 결과 확인**

Run: `npx drizzle-kit studio`
Expected: 브라우저에서 `subject` 테이블에 15행. Ctrl+C로 종료.

- [ ] **Step 4: 커밋**

```bash
git add src/db/seed.ts
git commit -m "feat: 과목 시드 데이터"
```

---

## Task 7: 인증 (단일 비밀번호)

1인 사용이므로 계정 체계 없이 비밀번호 하나와 서명된 쿠키만 쓴다.

**Files:**
- Create: `src/lib/auth.ts`, `src/app/login/page.tsx`, `src/app/login/actions.ts`, `src/middleware.ts`, `public/robots.txt`
- Test: `tests/lib/auth.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/lib/auth.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { signToken, verifyToken } from '@/lib/auth'

const SECRET = 'test-secret-value-long-enough'

describe('signToken / verifyToken', () => {
  it('서명한 토큰을 되읽을 수 있다', () => {
    const token = signToken(SECRET, 1893456000000)
    expect(verifyToken(SECRET, token, 1000)).toBe(true)
  })

  it('만료된 토큰은 거부한다', () => {
    const token = signToken(SECRET, 1000)
    expect(verifyToken(SECRET, token, 2000)).toBe(false)
  })

  it('다른 비밀키로 서명한 토큰은 거부한다', () => {
    const token = signToken('other-secret-value-long', 1893456000000)
    expect(verifyToken(SECRET, token, 1000)).toBe(false)
  })

  it('변조된 토큰은 거부한다', () => {
    const token = signToken(SECRET, 1893456000000)
    const tampered = token.replace(/^\d+/, '9999999999999')
    expect(verifyToken(SECRET, tampered, 1000)).toBe(false)
  })

  it('형식이 잘못된 토큰은 거부한다', () => {
    expect(verifyToken(SECRET, 'garbage', 1000)).toBe(false)
    expect(verifyToken(SECRET, '', 1000)).toBe(false)
  })
})
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npx vitest run tests/lib/auth.test.ts`
Expected: FAIL — `Failed to resolve import "@/lib/auth"`

- [ ] **Step 3: 최소 구현**

`src/lib/auth.ts`:

```typescript
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

export const SESSION_COOKIE = 'curriculum_session'
/** 30일 */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30

function sign(secret: string, payload: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex')
}

/** `<만료시각ms>.<서명>` 형태의 토큰을 만든다 */
export function signToken(secret: string, expiresAt: number): string {
  const payload = String(expiresAt)
  return `${payload}.${sign(secret, payload)}`
}

export function verifyToken(secret: string, token: string, now: number): boolean {
  const dot = token.indexOf('.')
  if (dot <= 0) return false

  const payload = token.slice(0, dot)
  const given = token.slice(dot + 1)
  if (!/^\d+$/.test(payload)) return false

  const expected = sign(secret, payload)
  if (given.length !== expected.length) return false
  if (!timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return false

  return Number(payload) > now
}

/** 서버 컴포넌트에서 호출한다. 실패 시 /login으로 보낸다. */
export async function requireAuth(): Promise<void> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value ?? ''
  if (!verifyToken(process.env.SESSION_SECRET!, token, Date.now())) {
    redirect('/login')
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/lib/auth.test.ts`
Expected: PASS — 5 passed

- [ ] **Step 5: 로그인 서버 액션 작성**

`src/app/login/actions.ts`:

```typescript
'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { signToken, SESSION_COOKIE, SESSION_MAX_AGE } from '@/lib/auth'

export async function login(_prev: string | null, formData: FormData) {
  const password = String(formData.get('password') ?? '')

  if (password !== process.env.APP_PASSWORD) {
    return '비밀번호가 맞지 않습니다.'
  }

  const expiresAt = Date.now() + SESSION_MAX_AGE * 1000
  const token = signToken(process.env.SESSION_SECRET!, expiresAt)

  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  })

  redirect('/')
}
```

- [ ] **Step 6: 로그인 화면 작성**

`src/app/login/page.tsx`:

```tsx
'use client'

import { useActionState } from 'react'
import { login } from './actions'

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null)

  return (
    <main className="flex min-h-screen items-center justify-center
                     bg-gradient-to-br from-teal-400 to-emerald-300">
      <form action={action} className="w-80 rounded-lg bg-white/95 p-8 shadow-xl">
        <h1 className="mb-1 text-2xl font-bold text-teal-800">교육과정 관리</h1>
        <p className="mb-6 text-sm text-gray-500">개인용</p>

        <label className="block text-sm text-gray-700" htmlFor="password">
          비밀번호
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoFocus
          className="mt-1 w-full rounded border border-gray-300 px-3 py-2
                     focus:border-teal-500 focus:outline-none"
        />

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={pending}
          className="mt-4 w-full rounded bg-teal-600 py-2 text-white
                     hover:bg-teal-700 disabled:opacity-50"
        >
          {pending ? '확인 중…' : '등록'}
        </button>
      </form>
    </main>
  )
}
```

- [ ] **Step 7: 미들웨어로 전체 보호**

`src/middleware.ts`:

```typescript
import { NextResponse, type NextRequest } from 'next/server'

const SESSION_COOKIE = 'curriculum_session'

export function middleware(req: NextRequest) {
  // 서명 검증은 node:crypto가 필요해 Edge 미들웨어에서 못 한다.
  // 여기서는 쿠키 존재만 보고, 실제 검증은 각 페이지의 requireAuth가 한다.
  if (!req.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL('/login', req.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!login|_next/static|_next/image|favicon.ico|robots.txt).*)'],
}
```

- [ ] **Step 8: 검색엔진 차단**

`public/robots.txt`:

```
User-agent: *
Disallow: /
```

- [ ] **Step 9: 동작 확인**

Run: `npm run dev`
Expected:
- `http://localhost:3000` 접속 시 `/login`으로 이동
- 틀린 비밀번호 → "비밀번호가 맞지 않습니다."
- `.env.local`의 `APP_PASSWORD` 값 입력 → `/`로 이동

- [ ] **Step 10: 커밋**

```bash
git add src/lib/auth.ts src/app/login src/middleware.ts public/robots.txt tests/lib/auth.test.ts
git commit -m "feat: 단일 비밀번호 인증"
```

---

## Task 8: 학교·학년반 설정 화면

**Files:**
- Create: `src/lib/year.ts`, `src/app/setup/page.tsx`, `src/app/setup/actions.ts`, `src/app/setup/SettingForm.tsx`

- [ ] **Step 1: 현재 학년도 헬퍼 작성**

`src/lib/year.ts`:

```typescript
/** 학년도는 3월 시작이다. 1~2월은 전년도 학년도로 친다. */
export function currentSchoolYear(now: Date = new Date()): number {
  return now.getMonth() + 1 >= 3 ? now.getFullYear() : now.getFullYear() - 1
}
```

- [ ] **Step 2: 서버 액션 작성**

`src/app/setup/actions.ts`:

```typescript
'use server'

import { revalidatePath } from 'next/cache'
import { db, setting } from '@/db'

export async function saveSetting(_prev: string | null, formData: FormData) {
  const values = {
    year: Number(formData.get('year')),
    schoolName: String(formData.get('schoolName') ?? '').trim(),
    region: String(formData.get('region') ?? '').trim(),
    grade: Number(formData.get('grade')),
    classNo: Number(formData.get('classNo')),
    teacherName: String(formData.get('teacherName') ?? '').trim(),
  }

  if (!values.schoolName) return '학교명을 입력하세요.'
  if (!(values.grade >= 1 && values.grade <= 6)) return '학년은 1~6이어야 합니다.'
  if (!(values.classNo >= 1)) return '반은 1 이상이어야 합니다.'

  await db
    .insert(setting)
    .values(values)
    .onConflictDoUpdate({ target: setting.year, set: values })

  revalidatePath('/setup')
  return '저장했습니다.'
}
```

- [ ] **Step 3: 폼 컴포넌트 작성**

`src/app/setup/SettingForm.tsx`:

```tsx
'use client'

import type { ReactNode } from 'react'
import { useActionState } from 'react'
import { saveSetting } from './actions'

export interface Initial {
  schoolName: string
  region: string
  grade: number
  classNo: number
  teacherName: string
}

const INPUT =
  'w-full rounded border border-gray-300 px-3 py-2 focus:border-teal-500 focus:outline-none'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-3">
      <label className="text-sm text-gray-700">{label}</label>
      {children}
    </div>
  )
}

export function SettingForm({
  year,
  initial,
}: {
  year: number
  initial: Initial | null
}) {
  const [message, action, pending] = useActionState(saveSetting, null)

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="year" value={year} />

      <Field label="학년도">
        <span className="px-3 py-2">{year}학년도</span>
      </Field>

      <Field label="학교명">
        <input name="schoolName" defaultValue={initial?.schoolName ?? ''} className={INPUT} />
      </Field>

      <Field label="지역">
        <input
          name="region"
          defaultValue={initial?.region ?? ''}
          placeholder="경기"
          className={INPUT}
        />
      </Field>

      <Field label="학년">
        <select name="grade" defaultValue={initial?.grade ?? 6} className={INPUT}>
          {[1, 2, 3, 4, 5, 6].map((g) => (
            <option key={g} value={g}>{g}학년</option>
          ))}
        </select>
      </Field>

      <Field label="반">
        <input
          name="classNo"
          type="number"
          min={1}
          defaultValue={initial?.classNo ?? 1}
          className={INPUT}
        />
      </Field>

      <Field label="담임교사">
        <input name="teacherName" defaultValue={initial?.teacherName ?? ''} className={INPUT} />
      </Field>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-teal-600 px-6 py-2 text-white hover:bg-teal-700 disabled:opacity-50"
        >
          {pending ? '저장 중…' : '저장'}
        </button>
        {message && <span className="text-sm text-gray-700">{message}</span>}
      </div>
    </form>
  )
}
```

- [ ] **Step 4: 페이지 작성**

`src/app/setup/page.tsx`:

```tsx
import { eq } from 'drizzle-orm'
import { db, setting } from '@/db'
import { requireAuth } from '@/lib/auth'
import { currentSchoolYear } from '@/lib/year'
import { SettingForm } from './SettingForm'

export default async function SetupPage() {
  await requireAuth()

  const year = currentSchoolYear()
  const [row] = await db.select().from(setting).where(eq(setting.year, year))

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="mb-6 text-xl font-bold">학교 · 학년반 설정</h1>
      <SettingForm year={year} initial={row ?? null} />
    </main>
  )
}
```

- [ ] **Step 5: 동작 확인**

Run: `npm run dev`
Expected: `/setup`에서 값 입력 후 저장 → "저장했습니다." → 새로고침해도 값 유지.

- [ ] **Step 6: 커밋**

```bash
git add src/app/setup src/lib/year.ts
git commit -m "feat: 학교/학년반 설정 화면"
```

---

## Task 9: 학사일정 화면

날짜별 구분을 입력하고 학기별 수업일수를 자동 계산한다.

**Files:**
- Create: `src/app/setup/calendar/actions.ts`, `src/app/setup/calendar/CalendarEditor.tsx`, `src/app/setup/calendar/page.tsx`

- [ ] **Step 1: 서버 액션 작성**

`src/app/setup/calendar/actions.ts`:

```typescript
'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, calendarDay, term } from '@/db'
import { countSchoolDays, type CalendarDay, type DayKind } from '@/core/school-days'

/** 학기별 수업일수를 다시 세어 term에 반영한다 */
export async function recountSchoolDays(year: number) {
  const days = await db.select().from(calendarDay).where(eq(calendarDay.year, year))
  const terms = await db.select().from(term).where(eq(term.year, year))

  const list: CalendarDay[] = days.map((d) => ({ date: d.date, kind: d.kind }))

  for (const t of terms) {
    const schoolDays = countSchoolDays(list, t.startDate, t.endDate)
    await db.update(term).set({ schoolDays }).where(eq(term.id, t.id))
  }
}

/** 날짜 하나의 구분을 바꾼다 */
export async function setDayKind(
  year: number, date: string, kind: DayKind, label: string,
) {
  await db
    .insert(calendarDay)
    .values({ year, date, kind, label })
    .onConflictDoUpdate({
      target: [calendarDay.year, calendarDay.date],
      set: { kind, label },
    })

  await recountSchoolDays(year)
  revalidatePath('/setup/calendar')
}

/** 학기 기간을 저장한다 */
export async function saveTerm(
  year: number, semester: number, startDate: string, endDate: string,
) {
  await db
    .insert(term)
    .values({ year, semester, startDate, endDate, schoolDays: 0 })
    .onConflictDoUpdate({
      target: [term.year, term.semester],
      set: { startDate, endDate },
    })

  await recountSchoolDays(year)
  revalidatePath('/setup/calendar')
}

/** 기간 내 평일을 수업일로 채운다. 이미 지정된 날은 건드리지 않는다 */
export async function fillWeekdays(year: number, from: string, to: string) {
  const existing = await db.select().from(calendarDay).where(eq(calendarDay.year, year))
  const taken = new Set(existing.map((d) => d.date))

  const rows: { year: number; date: string; kind: DayKind; label: string }[] = []
  for (const d = new Date(from); d <= new Date(to); d.setDate(d.getDate() + 1)) {
    const dow = d.getDay()
    if (dow === 0 || dow === 6) continue
    const date = d.toISOString().slice(0, 10)
    if (taken.has(date)) continue
    rows.push({ year, date, kind: 'class', label: '' })
  }

  if (rows.length > 0) await db.insert(calendarDay).values(rows)

  await recountSchoolDays(year)
  revalidatePath('/setup/calendar')
}
```

- [ ] **Step 2: 편집 컴포넌트 작성**

`src/app/setup/calendar/CalendarEditor.tsx`:

```tsx
'use client'

import { useState, useTransition } from 'react'
import { setDayKind, saveTerm, fillWeekdays } from './actions'
import type { DayKind } from '@/core/school-days'

const KIND_LABEL: Record<DayKind, string> = {
  class: '수업일', holiday: '공휴일', closed: '휴업일', vacation: '방학',
}
const KIND_COLOR: Record<DayKind, string> = {
  class: 'bg-white', holiday: 'bg-red-100', closed: 'bg-orange-100', vacation: 'bg-gray-200',
}

const INPUT = 'rounded border border-gray-300 px-2 py-1 text-sm'
const BTN = 'rounded bg-teal-600 px-4 py-1 text-sm text-white hover:bg-teal-700 disabled:opacity-50'

export interface Day { date: string; kind: DayKind; label: string }
export interface Term { semester: number; startDate: string; endDate: string; schoolDays: number }

export function CalendarEditor({
  year, days, terms,
}: {
  year: number
  days: Day[]
  terms: Term[]
}) {
  const [pending, start] = useTransition()
  const [selected, setSelected] = useState('')
  const byDate = new Map(days.map((d) => [d.date, d]))

  const t1 = terms.find((t) => t.semester === 1)
  const t2 = terms.find((t) => t.semester === 2)
  const totalDays = (t1?.schoolDays ?? 0) + (t2?.schoolDays ?? 0)
  const ratio = totalDays > 0 ? Math.round(((t1?.schoolDays ?? 0) / totalDays) * 100) : 0

  return (
    <div className="space-y-8">
      <section className="rounded border border-gray-300 p-4">
        <h2 className="mb-3 font-semibold">학기 기간</h2>
        {[1, 2].map((sem) => {
          const t = terms.find((x) => x.semester === sem)
          return (
            <form
              key={sem}
              action={(fd) => {
                start(async () => {
                  await saveTerm(year, sem, String(fd.get('start')), String(fd.get('end')))
                })
              }}
              className="mb-2 flex items-center gap-2"
            >
              <span className="w-16 text-sm">{sem}학기</span>
              <input type="date" name="start" defaultValue={t?.startDate ?? ''} className={INPUT} />
              <span>~</span>
              <input type="date" name="end" defaultValue={t?.endDate ?? ''} className={INPUT} />
              <button type="submit" disabled={pending} className={BTN}>저장</button>
              <span className="ml-2 text-sm font-semibold text-teal-700">
                수업일수 {t?.schoolDays ?? 0}일
              </span>
            </form>
          )
        })}

        {totalDays > 0 && (
          <p className="mt-3 text-sm text-gray-600">
            수업일수 비례 = <b>{ratio} : {100 - ratio}</b>
          </p>
        )}
      </section>

      <section className="rounded border border-gray-300 p-4">
        <h2 className="mb-3 font-semibold">평일 일괄 채우기</h2>
        <form
          action={(fd) => {
            start(async () => {
              await fillWeekdays(year, String(fd.get('from')), String(fd.get('to')))
            })
          }}
          className="flex items-center gap-2"
        >
          <input type="date" name="from" defaultValue={t1?.startDate ?? ''} className={INPUT} />
          <span>~</span>
          <input type="date" name="to" defaultValue={t2?.endDate ?? ''} className={INPUT} />
          <button type="submit" disabled={pending} className={BTN}>
            평일을 수업일로 채우기
          </button>
        </form>
        <p className="mt-2 text-sm text-gray-500">
          주말은 제외합니다. 이미 지정한 날은 그대로 둡니다. 채운 뒤 공휴일·휴업일만 바꾸세요.
        </p>
      </section>

      <section className="rounded border border-gray-300 p-4">
        <h2 className="mb-3 font-semibold">
          지정된 날짜 <span className="font-normal text-gray-500">({days.length}일)</span>
        </h2>

        <div className="grid grid-cols-7 gap-1">
          {days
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

        {selected && (
          <form
            action={(fd) => {
              start(async () => {
                await setDayKind(
                  year, selected,
                  fd.get('kind') as DayKind,
                  String(fd.get('label') ?? ''),
                )
                setSelected('')
              })
            }}
            className="mt-4 flex items-center gap-2 rounded bg-gray-50 p-3"
          >
            <b className="text-sm">{selected}</b>
            <select
              name="kind"
              defaultValue={byDate.get(selected)?.kind ?? 'class'}
              className={INPUT}
            >
              {(Object.keys(KIND_LABEL) as DayKind[]).map((k) => (
                <option key={k} value={k}>{KIND_LABEL[k]}</option>
              ))}
            </select>
            <input
              name="label"
              defaultValue={byDate.get(selected)?.label ?? ''}
              placeholder="명칭 (예: 학교장재량휴업일)"
              className={INPUT}
            />
            <button type="submit" disabled={pending} className={BTN}>변경</button>
          </form>
        )}
      </section>
    </div>
  )
}
```

- [ ] **Step 3: 페이지 작성**

`src/app/setup/calendar/page.tsx`:

```tsx
import { eq } from 'drizzle-orm'
import { db, calendarDay, term } from '@/db'
import { requireAuth } from '@/lib/auth'
import { currentSchoolYear } from '@/lib/year'
import { CalendarEditor } from './CalendarEditor'

export default async function CalendarPage() {
  await requireAuth()

  const year = currentSchoolYear()
  const days = await db.select().from(calendarDay).where(eq(calendarDay.year, year))
  const terms = await db.select().from(term).where(eq(term.year, year))

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="mb-1 text-xl font-bold">학사일정 · 공휴일</h1>
      <p className="mb-6 text-sm text-gray-500">
        수업일로 지정한 날만 시수 계산에 들어갑니다.
      </p>
      <CalendarEditor
        year={year}
        days={days.map((d) => ({ date: d.date, kind: d.kind, label: d.label }))}
        terms={terms.map((t) => ({
          semester: t.semester,
          startDate: t.startDate,
          endDate: t.endDate,
          schoolDays: t.schoolDays,
        }))}
      />
    </main>
  )
}
```

- [ ] **Step 4: 동작 확인**

Run: `npm run dev`
Expected:
- `/setup/calendar`에서 1학기 `2026-03-02 ~ 2026-07-24`, 2학기 `2026-08-19 ~ 2026-12-31` 저장
- "평일을 수업일로 채우기" → 날짜 격자가 채워짐
- 아무 날짜나 클릭해 "공휴일"로 바꾸면 수업일수가 1 줄어듦

- [ ] **Step 5: 커밋**

```bash
git add src/app/setup/calendar
git commit -m "feat: 학사일정 화면 + 수업일수 자동 집계"
```

---

## Task 10: 시간배당 화면

기준시수·편성시수를 입력하면 증감시수·증감비율이 실시간 계산된다.

**Files:**
- Create: `src/app/setup/hours/actions.ts`, `src/app/setup/hours/HoursEditor.tsx`, `src/app/setup/hours/page.tsx`

- [ ] **Step 1: 서버 액션 작성**

`src/app/setup/hours/actions.ts`:

```typescript
'use server'

import { revalidatePath } from 'next/cache'
import { db, hourAllocation } from '@/db'

export interface HoursInput {
  subjectId: number
  standardHours: number
  plannedHours: number
}

export async function saveHours(year: number, grade: number, rows: HoursInput[]) {
  for (const r of rows) {
    await db
      .insert(hourAllocation)
      .values({ year, grade, ...r })
      .onConflictDoUpdate({
        target: [hourAllocation.year, hourAllocation.grade, hourAllocation.subjectId],
        set: { standardHours: r.standardHours, plannedHours: r.plannedHours },
      })
  }
  revalidatePath('/setup/hours')
  revalidatePath('/setup/split')
}
```

- [ ] **Step 2: 편집 컴포넌트 작성**

`src/app/setup/hours/HoursEditor.tsx`:

```tsx
'use client'

import { useState, useTransition } from 'react'
import { calcDiffRow } from '@/core/hour-diff'
import { saveHours } from './actions'

export interface Row {
  subjectId: number
  subject: string
  standard: number
  planned: number
}

const BTN = 'rounded bg-teal-600 px-6 py-2 text-white hover:bg-teal-700 disabled:opacity-50'

function NumberRow({
  label, rows, field, total, onChange,
}: {
  label: string
  rows: Row[]
  field: 'standard' | 'planned'
  total: number
  onChange: (subjectId: number, value: number) => void
}) {
  return (
    <tr>
      <td className="border border-gray-400 bg-blue-50 px-2 py-1">{label}</td>
      {rows.map((r) => (
        <td key={r.subjectId} className="border border-gray-400 p-0">
          <input
            type="number"
            value={r[field]}
            onChange={(e) => onChange(r.subjectId, Number(e.target.value) || 0)}
            className="w-full px-1 py-1 text-center focus:bg-yellow-50 focus:outline-none"
          />
        </td>
      ))}
      <td className="border border-gray-400 bg-yellow-100 px-2 py-1 text-center font-bold">
        {total}
      </td>
    </tr>
  )
}

export function HoursEditor({
  year, grade, rows: initial,
}: {
  year: number
  grade: number
  rows: Row[]
}) {
  const [rows, setRows] = useState(initial)
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')

  const { rows: computed, total } = calcDiffRow(rows)

  function update(subjectId: number, field: 'standard' | 'planned', value: number) {
    setRows((prev) =>
      prev.map((r) => (r.subjectId === subjectId ? { ...r, [field]: value } : r)),
    )
  }

  function save() {
    start(async () => {
      await saveHours(
        year, grade,
        rows.map((r) => ({
          subjectId: r.subjectId,
          standardHours: r.standard,
          plannedHours: r.planned,
        })),
      )
      setMessage('저장했습니다.')
    })
  }

  return (
    <>
      <div className="overflow-auto border border-gray-400">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-blue-100">
              <th className="border border-gray-400 px-2 py-1 text-left">구분 - 과목</th>
              {computed.map((r) => (
                <th key={r.subjectId} className="border border-gray-400 px-2 py-1 font-normal">
                  {r.subject}
                </th>
              ))}
              <th className="border border-gray-400 bg-yellow-100 px-2 py-1">총계</th>
            </tr>
          </thead>
          <tbody>
            <NumberRow
              label="기준시수"
              rows={rows}
              field="standard"
              total={total.standard}
              onChange={(id, v) => update(id, 'standard', v)}
            />
            <NumberRow
              label="편성시수"
              rows={rows}
              field="planned"
              total={total.planned}
              onChange={(id, v) => update(id, 'planned', v)}
            />
            <tr>
              <td className="border border-gray-400 bg-blue-50 px-2 py-1">증감시수</td>
              {computed.map((r) => (
                <td
                  key={r.subjectId}
                  className={`border border-gray-400 px-2 py-1 text-center font-semibold ${
                    r.diff < 0 ? 'text-blue-700' : r.diff > 0 ? 'text-red-600' : 'text-gray-400'
                  }`}
                >
                  {r.diff}
                </td>
              ))}
              <td className="border border-gray-400 bg-yellow-100 px-2 py-1 text-center font-bold">
                {total.diff}
              </td>
            </tr>
            <tr>
              <td className="border border-gray-400 bg-blue-50 px-2 py-1">증감비율</td>
              {computed.map((r) => (
                <td
                  key={r.subjectId}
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
        <button onClick={save} disabled={pending} className={BTN}>
          {pending ? '저장 중…' : '저장'}
        </button>
        {message && <span className="text-sm text-gray-700">{message}</span>}
      </div>
    </>
  )
}
```

- [ ] **Step 3: 페이지 작성**

`src/app/setup/hours/page.tsx`:

```tsx
import { and, eq, lte, gte } from 'drizzle-orm'
import { db, subject, hourAllocation, setting } from '@/db'
import { requireAuth } from '@/lib/auth'
import { currentSchoolYear } from '@/lib/year'
import { HoursEditor } from './HoursEditor'

export default async function HoursPage() {
  await requireAuth()

  const year = currentSchoolYear()
  const [cfg] = await db.select().from(setting).where(eq(setting.year, year))
  const grade = cfg?.grade ?? 6

  const subjects = await db
    .select()
    .from(subject)
    .where(and(lte(subject.gradeFrom, grade), gte(subject.gradeTo, grade)))
    .orderBy(subject.sortOrder)

  const saved = await db
    .select()
    .from(hourAllocation)
    .where(and(eq(hourAllocation.year, year), eq(hourAllocation.grade, grade)))

  const byId = new Map(saved.map((h) => [h.subjectId, h]))

  return (
    <main className="mx-auto max-w-6xl p-8">
      <h1 className="mb-1 text-xl font-bold">교육과정 시간배당</h1>
      <p className="mb-6 text-sm text-gray-500">
        {year}학년도 {grade}학년 · 증감시수와 증감비율은 자동 계산됩니다.
      </p>
      <HoursEditor
        year={year}
        grade={grade}
        rows={subjects.map((s) => ({
          subjectId: s.id,
          subject: s.name,
          standard: byId.get(s.id)?.standardHours ?? 0,
          planned: byId.get(s.id)?.plannedHours ?? 0,
        }))}
      />
    </main>
  )
}
```

- [ ] **Step 4: 실제 값으로 확인**

Run: `npm run dev`

`/setup/hours`에서 6학년 값을 입력한다.

| 과목 | 기준 | 편성 |
|---|---|---|
| 국어 | 204 | 196 |
| 사회 | 102 | 98 |
| 도덕 | 34 | 32 |
| 수학 | 136 | 132 |
| 과학 | 102 | 102 |
| 실과 | 68 | 64 |
| 체육 | 102 | 102 |
| 음악 | 68 | 68 |
| 미술 | 68 | 68 |
| 영어 | 102 | 102 |
| 창의적체험활동 | 102 | 92 |
| 학교자율시간 | 0 | 0 |

Expected: 증감시수 `-8 -4 -2 -4 0 -4 0 0 0 0 -10 0`, 총계 **-32**.
증감비율 `-4% -4% -6% -3% 0% -6% 0% 0% 0% 0% -10% 0%`, 총계 **-3%**.
**원본 스크린샷과 일치해야 한다.**

- [ ] **Step 5: 커밋**

```bash
git add src/app/setup/hours
git commit -m "feat: 시간배당 화면 (증감 실시간 계산)"
```

---

## Task 11: 학기 배분 화면

**Files:**
- Create: `src/app/setup/split/actions.ts`, `src/app/setup/split/SplitEditor.tsx`, `src/app/setup/split/page.tsx`

- [ ] **Step 1: 서버 액션 작성**

`src/app/setup/split/actions.ts`:

```typescript
'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, hourAllocation } from '@/db'

/** term1Hours를 저장한다. null이면 자동계산값을 쓴다는 뜻이다. */
export async function saveTerm1Hours(
  year: number, grade: number, subjectId: number, term1: number | null,
) {
  await db
    .update(hourAllocation)
    .set({ term1Hours: term1 })
    .where(
      and(
        eq(hourAllocation.year, year),
        eq(hourAllocation.grade, grade),
        eq(hourAllocation.subjectId, subjectId),
      ),
    )
  revalidatePath('/setup/split')
}
```

- [ ] **Step 2: 편집 컴포넌트 작성**

`src/app/setup/split/SplitEditor.tsx`:

```tsx
'use client'

import { useTransition } from 'react'
import { splitByTerm } from '@/core/term-split'
import { saveTerm1Hours } from './actions'

export interface Row {
  subjectId: number
  subject: string
  planned: number
  term1Override: number | null
}

export function SplitEditor({
  year, grade, days1, days2, rows,
}: {
  year: number
  grade: number
  days1: number
  days2: number
  rows: Row[]
}) {
  const [pending, start] = useTransition()

  const ratio = days1 + days2 > 0 ? Math.round((days1 / (days1 + days2)) * 100) : 50

  const computed = rows.map((r) => {
    const auto = splitByTerm(r.planned, { days1, days2 })
    const term1 = r.term1Override ?? auto.term1
    return {
      ...r,
      auto: auto.term1,
      term1,
      term2: r.planned - term1,
      manual: r.term1Override !== null,
    }
  })

  const sum1 = computed.reduce((s, r) => s + r.term1, 0)
  const sum2 = computed.reduce((s, r) => s + r.term2, 0)

  return (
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
              <tr key={r.subjectId} className="odd:bg-white even:bg-gray-50">
                <td className="border border-gray-400 px-2 py-1">{r.subject}</td>
                <td className="border border-gray-400 px-2 py-1 text-center">{r.planned}</td>
                <td className="border border-gray-400 p-0">
                  <input
                    type="number"
                    defaultValue={r.term1}
                    disabled={pending}
                    onBlur={(e) => {
                      const v = Number(e.target.value) || 0
                      if (v === r.term1) return
                      start(async () => {
                        await saveTerm1Hours(
                          year, grade, r.subjectId,
                          v === r.auto ? null : v,
                        )
                      })
                    }}
                    className={`w-full px-1 py-1 text-center focus:bg-yellow-50 focus:outline-none ${
                      r.manual ? 'font-semibold text-red-600' : ''
                    }`}
                  />
                </td>
                <td className="border border-gray-400 px-2 py-1 text-center">{r.term2}</td>
                <td className="border border-gray-400 px-2 py-1 text-center text-gray-400">
                  {r.auto}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-yellow-100 font-bold">
              <td className="border border-gray-400 px-2 py-1">본교기준</td>
              <td className="border border-gray-400 px-2 py-1 text-center">{sum1 + sum2}</td>
              <td className="border border-gray-400 px-2 py-1 text-center">{sum1}</td>
              <td className="border border-gray-400 px-2 py-1 text-center">{sum2}</td>
              <td className="border border-gray-400" />
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="mt-3 text-sm text-gray-500">
        빨간 숫자는 자동계산을 덮어쓴 값입니다. 자동계산값과 같게 입력하면 자동으로 되돌아갑니다.
      </p>
    </>
  )
}
```

- [ ] **Step 3: 페이지 작성**

`src/app/setup/split/page.tsx`:

```tsx
import { and, eq } from 'drizzle-orm'
import { db, subject, hourAllocation, setting, term } from '@/db'
import { requireAuth } from '@/lib/auth'
import { currentSchoolYear } from '@/lib/year'
import { SplitEditor } from './SplitEditor'

export default async function SplitPage() {
  await requireAuth()

  const year = currentSchoolYear()
  const [cfg] = await db.select().from(setting).where(eq(setting.year, year))
  const grade = cfg?.grade ?? 6

  const terms = await db.select().from(term).where(eq(term.year, year))
  const days1 = terms.find((t) => t.semester === 1)?.schoolDays ?? 0
  const days2 = terms.find((t) => t.semester === 2)?.schoolDays ?? 0

  const rows = await db
    .select({
      subjectId: hourAllocation.subjectId,
      subject: subject.name,
      planned: hourAllocation.plannedHours,
      term1Override: hourAllocation.term1Hours,
    })
    .from(hourAllocation)
    .innerJoin(subject, eq(subject.id, hourAllocation.subjectId))
    .where(and(eq(hourAllocation.year, year), eq(hourAllocation.grade, grade)))
    .orderBy(subject.sortOrder)

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="mb-1 text-xl font-bold">학기별 시수 배분</h1>
      <p className="mb-6 text-sm text-gray-500">
        수업일수 비례로 자동 계산합니다. 값을 직접 고치면 그 값이 우선합니다.
      </p>
      <SplitEditor year={year} grade={grade} days1={days1} days2={days2} rows={rows} />
    </main>
  )
}
```

- [ ] **Step 4: 실제 값으로 확인**

Run: `npm run dev`

Expected: 1학기 98일 / 2학기 92일 상태에서 6학년 자동계산이
`101 51 17 68 53 33 53 35 35 53 47`, 1학기 합계 **546**.
창체를 48로 고치면 빨간색이 되고 2학기가 44, 합계가 **547 / 509 / 1056**.
**원본 스크린샷과 일치한다.**

- [ ] **Step 5: 커밋**

```bash
git add src/app/setup/split
git commit -m "feat: 학기별 시수 배분 화면"
```

---

## Task 12: 검인정 교과서 화면

**Files:**
- Create: `src/app/setup/textbook/actions.ts`, `src/app/setup/textbook/TextbookEditor.tsx`, `src/app/setup/textbook/page.tsx`

- [ ] **Step 1: 서버 액션 작성**

`src/app/setup/textbook/actions.ts`:

```typescript
'use server'

import { revalidatePath } from 'next/cache'
import { db, textbook } from '@/db'

export async function saveTextbook(
  year: number, grade: number, subjectId: number, publisher: string,
) {
  await db
    .insert(textbook)
    .values({ year, grade, subjectId, publisher })
    .onConflictDoUpdate({
      target: [textbook.year, textbook.grade, textbook.subjectId],
      set: { publisher },
    })
  revalidatePath('/setup/textbook')
}
```

- [ ] **Step 2: 편집 컴포넌트 작성**

`src/app/setup/textbook/TextbookEditor.tsx`:

```tsx
'use client'

import { useTransition } from 'react'
import { saveTextbook } from './actions'

/** 초등 검인정 주요 출판사 */
const PUBLISHERS = [
  '아이스크림', '천재교육', '천재교과서', '비상교육', '미래엔',
  '동아출판', '지학사', 'YBM', '대교', '금성출판사', '교학사',
]

export interface Row {
  subjectId: number
  subject: string
  publisher: string
}

export function TextbookEditor({
  year, grade, rows,
}: {
  year: number
  grade: number
  rows: Row[]
}) {
  const [pending, start] = useTransition()

  return (
    <div className="space-y-2 rounded border border-gray-300 p-4">
      {rows.map((r) => (
        <div key={r.subjectId} className="grid grid-cols-[5rem_1fr] items-center gap-3">
          <label className="text-sm text-gray-700">{r.subject}</label>
          <select
            defaultValue={r.publisher}
            disabled={pending}
            onChange={(e) => {
              const publisher = e.target.value
              start(async () => {
                await saveTextbook(year, grade, r.subjectId, publisher)
              })
            }}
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
  )
}
```

- [ ] **Step 3: 페이지 작성**

`src/app/setup/textbook/page.tsx`:

```tsx
import { and, eq, lte, gte, inArray } from 'drizzle-orm'
import { db, subject, textbook, setting } from '@/db'
import { requireAuth } from '@/lib/auth'
import { currentSchoolYear } from '@/lib/year'
import { TextbookEditor } from './TextbookEditor'

/** 국어·도덕은 국정이라 검인정 선택 대상이 아니다 */
const CERTIFIED = ['soc', 'mat', 'sci', 'prac', 'pe', 'mus', 'art', 'eng']

export default async function TextbookPage() {
  await requireAuth()

  const year = currentSchoolYear()
  const [cfg] = await db.select().from(setting).where(eq(setting.year, year))
  const grade = cfg?.grade ?? 6

  const subjects = await db
    .select()
    .from(subject)
    .where(
      and(
        inArray(subject.code, CERTIFIED),
        lte(subject.gradeFrom, grade),
        gte(subject.gradeTo, grade),
      ),
    )
    .orderBy(subject.sortOrder)

  const saved = await db
    .select()
    .from(textbook)
    .where(and(eq(textbook.year, year), eq(textbook.grade, grade)))

  const byId = new Map(saved.map((t) => [t.subjectId, t.publisher]))

  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="mb-1 text-xl font-bold">검인정 교과서 선택</h1>
      <p className="mb-6 text-sm text-gray-500">
        {year}학년도 {grade}학년 · 진도표 자동 채움의 기준이 됩니다.
      </p>
      <TextbookEditor
        year={year}
        grade={grade}
        rows={subjects.map((s) => ({
          subjectId: s.id,
          subject: s.name,
          publisher: byId.get(s.id) ?? '',
        }))}
      />
    </main>
  )
}
```

- [ ] **Step 4: 동작 확인**

Run: `npm run dev`
Expected: `/setup/textbook`에서 과목별 출판사를 고르면 즉시 저장되고, 새로고침해도 유지된다.

- [ ] **Step 5: 커밋**

```bash
git add src/app/setup/textbook
git commit -m "feat: 검인정 교과서 선택 화면"
```

---

## Task 13: 대시보드 + 네비게이션

**Files:**
- Create: `src/components/Nav.tsx`, `src/app/page.tsx`
- Modify: `src/app/layout.tsx`, `src/app/setup/page.tsx`, `src/app/setup/calendar/page.tsx`, `src/app/setup/hours/page.tsx`, `src/app/setup/split/page.tsx`, `src/app/setup/textbook/page.tsx`

- [ ] **Step 1: 네비게이션 작성**

`src/components/Nav.tsx`:

```tsx
import Link from 'next/link'

const ITEMS = [
  { href: '/setup', label: '학교·학년반' },
  { href: '/setup/calendar', label: '학사일정' },
  { href: '/setup/hours', label: '시간배당' },
  { href: '/setup/split', label: '학기배분' },
  { href: '/setup/textbook', label: '교과서' },
]

export function Nav({ title }: { title: string }) {
  return (
    <header className="bg-gradient-to-r from-blue-600 to-blue-400 px-4 py-2 text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-4">
        <Link href="/" className="font-bold">{title}</Link>
        <nav className="flex gap-1 text-sm">
          {ITEMS.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className="rounded bg-white/15 px-3 py-1 hover:bg-white/30"
            >
              {i.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}
```

- [ ] **Step 2: 레이아웃 교체**

`src/app/layout.tsx` 전체를 아래로 교체:

```tsx
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '교육과정 관리',
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-gray-100 text-gray-900">{children}</body>
    </html>
  )
}
```

- [ ] **Step 3: 대시보드 작성**

`src/app/page.tsx`:

```tsx
import Link from 'next/link'
import { eq } from 'drizzle-orm'
import { db, setting, term } from '@/db'
import { requireAuth } from '@/lib/auth'
import { currentSchoolYear } from '@/lib/year'
import { Nav } from '@/components/Nav'

const MODULES = [
  { href: '/setup/calendar', label: '학사일정', desc: '공휴일 · 휴업일' },
  { href: '/setup/hours', label: '시간배당', desc: '기준 · 편성 · 증감' },
  { href: '/setup/split', label: '학기배분', desc: '수업일수 비례' },
  { href: '/setup/textbook', label: '교과서', desc: '검인정 선택' },
  { href: '/setup', label: '학교·학년반', desc: '기본 설정' },
]

export default async function HomePage() {
  await requireAuth()

  const year = currentSchoolYear()
  const [cfg] = await db.select().from(setting).where(eq(setting.year, year))
  const terms = await db.select().from(term).where(eq(term.year, year))

  const title = cfg
    ? `${cfg.schoolName}${cfg.region ? `(${cfg.region})` : ''} ${cfg.grade}학년 ${cfg.classNo}반`
    : '교육과정 관리'

  return (
    <>
      <Nav title={title} />
      <main className="mx-auto max-w-4xl p-8">
        <h1 className="mb-6 text-xl font-bold">{year}학년도</h1>

        {!cfg && (
          <p className="mb-6 rounded border border-amber-400 bg-amber-50 p-4 text-sm">
            학교·학년반 설정이 비어 있습니다.{' '}
            <Link href="/setup" className="font-semibold text-teal-700 underline">
              먼저 설정하세요.
            </Link>
          </p>
        )}

        <section className="mb-8 grid grid-cols-2 gap-3 text-sm">
          {[1, 2].map((sem) => {
            const t = terms.find((x) => x.semester === sem)
            return (
              <div key={sem} className="rounded border border-gray-300 bg-white p-4">
                <div className="font-semibold">{sem}학기</div>
                <div className="mt-1 text-gray-600">
                  {t ? `${t.startDate} ~ ${t.endDate}` : '기간 미설정'}
                </div>
                <div className="mt-1 text-lg font-bold text-teal-700">
                  수업일수 {t?.schoolDays ?? 0}일
                </div>
              </div>
            )
          })}
        </section>

        <section className="grid grid-cols-3 gap-4">
          {MODULES.map((m) => (
            <Link
              key={m.href}
              href={m.href}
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

- [ ] **Step 4: 설정 화면 5개에 네비 추가**

`src/app/setup/page.tsx`, `setup/calendar/page.tsx`, `setup/hours/page.tsx`,
`setup/split/page.tsx`, `setup/textbook/page.tsx` 각각에서:

1. 상단에 `import { Nav } from '@/components/Nav'` 추가
2. `return (` 뒤의 `<main …>…</main>`을 `<><Nav title="교육과정 관리" /><main …>…</main></>`로 감싼다

- [ ] **Step 5: 전체 동작 확인**

Run: `npm run dev`
Expected: 로그인 → 대시보드에 학기별 수업일수가 보이고, 5개 카드로 각 설정 화면 이동이 된다.

Run: `npm test`
Expected: PASS — 4 test files, 27 passed

- [ ] **Step 6: 커밋**

```bash
git add src/app src/components/Nav.tsx
git commit -m "feat: 대시보드 + 네비게이션"
```

---

## Task 14: 엑셀 반입 (학사일정)

원본 프로그램에서 내보낸 학사일정을 반입한다. 매년 새 학년도 시작 때 재사용된다.

**Files:**
- Create: `src/lib/excel.ts`, `src/app/setup/calendar/ImportForm.tsx`
- Modify: `src/app/setup/calendar/actions.ts`, `src/app/setup/calendar/page.tsx`
- Test: `tests/lib/excel.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`tests/lib/excel.test.ts`:

```typescript
import { describe, it, expect } from 'vitest'
import { parseCalendarRows } from '@/lib/excel'

describe('parseCalendarRows', () => {
  it('날짜와 구분을 읽는다', () => {
    const rows = [
      { 날짜: '2026-03-02', 구분: '수업일', 명칭: '' },
      { 날짜: '2026-03-03', 구분: '공휴일', 명칭: '삼일절' },
    ]
    expect(parseCalendarRows(rows)).toEqual([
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

    const kindText = String(row['구분'] ?? '').trim()
    byDate.set(date, {
      date,
      kind: KIND_MAP[kindText] ?? 'closed',
      label: String(row['명칭'] ?? '').trim(),
    })
  }

  return [...byDate.values()]
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `npx vitest run tests/lib/excel.test.ts`
Expected: PASS — 6 passed

- [ ] **Step 5: 반입 액션 추가**

`src/app/setup/calendar/actions.ts` 상단 import에 추가:

```typescript
import * as XLSX from 'xlsx'
import { parseCalendarRows } from '@/lib/excel'
```

같은 파일 맨 아래에 추가:

```typescript
export async function importCalendar(_prev: string | null, formData: FormData) {
  const year = Number(formData.get('year'))
  const file = formData.get('file')

  if (!(file instanceof File) || file.size === 0) {
    return '파일을 선택하세요.'
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const workbook = XLSX.read(buffer, { type: 'buffer' })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet)

  const parsed = parseCalendarRows(raw)
  if (parsed.length === 0) {
    return '읽을 수 있는 행이 없습니다. 헤더가 날짜 / 구분 / 명칭인지 확인하세요.'
  }

  for (const p of parsed) {
    await db
      .insert(calendarDay)
      .values({ year, ...p })
      .onConflictDoUpdate({
        target: [calendarDay.year, calendarDay.date],
        set: { kind: p.kind, label: p.label },
      })
  }

  await recountSchoolDays(year)
  revalidatePath('/setup/calendar')
  return `${parsed.length}일을 반입했습니다.`
}
```

- [ ] **Step 6: 반입 폼 작성**

`src/app/setup/calendar/ImportForm.tsx`:

```tsx
'use client'

import { useActionState } from 'react'
import { importCalendar } from './actions'

export function ImportForm({ year }: { year: number }) {
  const [message, action, pending] = useActionState(importCalendar, null)

  return (
    <section className="rounded border border-gray-300 p-4">
      <h2 className="mb-3 font-semibold">엑셀에서 반입</h2>
      <form action={action} className="flex items-center gap-2">
        <input type="hidden" name="year" value={year} />
        <input type="file" name="file" accept=".xlsx,.xls,.csv" className="text-sm" />
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-teal-600 px-4 py-1 text-sm text-white
                     hover:bg-teal-700 disabled:opacity-50"
        >
          {pending ? '반입 중…' : '반입'}
        </button>
        {message && <span className="text-sm text-gray-700">{message}</span>}
      </form>
      <p className="mt-2 text-sm text-gray-500">
        첫 시트의 <b>날짜 / 구분 / 명칭</b> 열을 읽습니다.
        구분은 수업일 · 공휴일 · 휴업일 · 방학 중 하나입니다.
      </p>
    </section>
  )
}
```

- [ ] **Step 7: 화면에 연결**

`src/app/setup/calendar/page.tsx` 상단 import에 추가:

```tsx
import { ImportForm } from './ImportForm'
```

`<CalendarEditor …/>` 바로 앞에 추가:

```tsx
<div className="mb-8">
  <ImportForm year={year} />
</div>
```

- [ ] **Step 8: 동작 확인**

테스트용 엑셀을 만든다. 첫 행이 헤더인 `.xlsx`:

| 날짜 | 구분 | 명칭 |
|---|---|---|
| 2026.3.2 | 수업일 | |
| 2026.3.3 | 수업일 | 시업식 |
| 2026.5.5 | 공휴일 | 어린이날 |

Run: `npm run dev`
Expected: `/setup/calendar`에서 반입 → "3일을 반입했습니다." → 날짜 격자에 3일이 나타나고 수업일수가 2로 잡힌다.

- [ ] **Step 9: 전체 테스트 확인**

Run: `npm test`
Expected: PASS — 5 test files, 33 passed

- [ ] **Step 10: 커밋**

```bash
git add src/lib/excel.ts src/app/setup/calendar tests/lib/excel.test.ts
git commit -m "feat: 학사일정 엑셀 반입"
```

---

## 0단계 완료 기준

전부 만족해야 1단계로 넘어간다.

- [ ] `npm test` 전부 통과 (5 files, 33 tests)
- [ ] 비밀번호로 로그인되고, 로그아웃 상태에서 모든 경로가 `/login`으로 튕긴다
- [ ] 학교·학년반이 저장되고 새로고침 후에도 유지된다
- [ ] 학사일정에서 평일 일괄 채우기 후 공휴일을 지정하면 수업일수가 즉시 반영된다
- [ ] 시간배당에 6학년 실제 값을 넣으면 증감시수 합계 **-32**, 증감비율 **-3%**
- [ ] 학기배분 자동계산이 1학기 **546**(창체 47), 창체를 48로 고치면 **547 / 509 / 1056**
- [ ] 검인정 교과서 선택이 즉시 저장된다
- [ ] 엑셀 반입으로 학사일정이 들어간다

## 1단계에 넘길 것

- `lesson` 테이블 및 엔진 6개
  (`expand` / `applyEvents` / `align` / `countHours` / `countAreas` / `fillProgress`)
- 기본시간표 · 행사 · 연간시간표 · 진도표 · 관련영역 · 주간학습안내 화면
- HWPX 출력
- **진도표 / 주간학습안내 출력 양식 캡처가 필요하다** — 설계 확정 전에 받아야 한다
