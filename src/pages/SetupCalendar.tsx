import { useEffect, useState } from 'react'
import * as XLSX from 'xlsx'
import { useStore } from '@/storage/StoreContext'
import { paths, type CalendarData } from '@/storage/types'
import { countSchoolDays, type DayKind } from '@/core/school-days'
import { currentSchoolYear } from '@/core/year'
import { parseCalendarRows } from '@/lib/excel'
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
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime())) return out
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
      .catch((err: unknown) => {
        setMessage(err instanceof Error ? err.message : '불러오지 못했습니다')
      })
      .finally(() => setLoading(false))
  }, [store, year])

  async function persist(next: CalendarData, note: string) {
    setData(next)
    setBusy(true)
    try {
      await store.save(paths.calendar(year), next, note)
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
    if (added.length === 0) {
      setMessage('새로 채울 평일이 없습니다.')
      return
    }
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

  async function importFile(file: File) {
    setBusy(true)
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const parsed = parseCalendarRows(
        XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet),
      )

      if (parsed.length === 0) {
        setMessage('읽을 수 있는 행이 없습니다. 헤더가 날짜 / 구분 / 명칭인지 확인하세요.')
        return
      }

      // 같은 날짜는 반입한 값이 이긴다
      const imported = new Set(parsed.map((p) => p.date))
      const kept = data.days.filter((d) => !imported.has(d.date))
      await persist(
        { ...data, days: [...kept, ...parsed] },
        `${year} 학사일정 ${parsed.length}일 반입`,
      )
      setMessage(`${parsed.length}일을 반입했습니다.`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '반입하지 못했습니다')
    } finally {
      setBusy(false)
    }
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
                    <input type="date" name="start" defaultValue={t?.startDate} className={INPUT} required />
                    <span>~</span>
                    <input type="date" name="end" defaultValue={t?.endDate} className={INPUT} required />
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
              <h2 className="mb-3 font-semibold">엑셀에서 반입</h2>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void importFile(f)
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
