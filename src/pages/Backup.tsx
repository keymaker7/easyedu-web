import { useState } from 'react'
import { useStore } from '@/storage/StoreContext'
import {
  paths,
  type CalendarData, type HoursData, type SettingData, type TextbookData,
} from '@/storage/types'
import {
  toSheets, fromSheets, saveSnapshot, clearYear, type Snapshot,
} from '@/lib/backup'
import { buildSample } from '@/lib/sample'
import { downloadWorkbook, readWorkbook } from '@/lib/workbook'
import { toWeeklyHours } from '@/core/weekly-hours'
import { subjectByCode } from '@/core/subjects'
import { currentSchoolYear } from '@/core/year'
import { Nav } from '@/components/Nav'

const BTN = 'rounded bg-teal-600 px-5 py-2 text-white hover:bg-teal-700 disabled:opacity-50'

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

  /** 작업 하나를 감싸 busy/message 처리를 한곳에서 한다 */
  async function run(job: () => Promise<string>) {
    setBusy(true)
    setMessage('')
    try {
      setMessage(await job())
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '실패했습니다')
    } finally {
      setBusy(false)
    }
  }

  const exportAll = () =>
    run(async () => {
      await downloadWorkbook(toSheets(await readSnapshot()), `교육과정_${year}_백업.xlsx`)
      return '내보냈습니다.'
    })

  /** 전담 시간표 프로그램의 과목설정 시트 형식으로 내보낸다 */
  const exportForTimetableApp = () =>
    run(async () => {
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
      if (id === 1) return '내보낼 시간배당이 없습니다. 먼저 편성시수를 입력하세요.'
      await downloadWorkbook({ 과목설정: rows }, `전담프로그램_과목설정_${year}.xlsx`)
      return '내보냈습니다. 전담 시간표 프로그램의 과목설정에서 불러오세요.'
    })

  const importAll = (file: File) =>
    run(async () => {
      const restored = await saveSnapshot(store, fromSheets(await readWorkbook(file)), '백업 복원')
      return restored.length > 0
        ? `복원했습니다 (${restored.join(' · ')}).`
        : '읽을 수 있는 시트가 없습니다. 내보낸 파일이 맞는지 확인하세요.'
    })

  const loadSample = () =>
    run(async () => {
      await saveSnapshot(store, buildSample(), '예시 자료')
      return '예시 자료를 넣었습니다. 각 화면에서 확인해 보세요.'
    })

  const clearAll = () => {
    const ok = window.confirm(
      `${year}학년도 자료를 전부 지웁니다.\n` +
        '되돌릴 수 없습니다. 먼저 엑셀로 내보내 두셨나요?',
    )
    if (!ok) return
    void run(async () => {
      await clearYear(store, year)
      return '전부 지웠습니다.'
    })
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
          <h2 className="mb-2 font-semibold">예시 자료</h2>
          <p className="mb-3 text-sm text-gray-600">
            화면이 어떻게 생겼는지 보려고 매번 손으로 채우지 않아도 됩니다.
            6학년 한 학급 기준으로 학사일정·시간배당·교과서를 한 번에 넣습니다.
            <b> 기존 자료는 덮어씁니다.</b>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={loadSample} disabled={busy} className={BTN}>
              예시 자료 넣기
            </button>
            <button
              onClick={clearAll}
              disabled={busy}
              className="rounded border border-red-400 px-4 py-2 text-sm text-red-700
                         hover:bg-red-50 disabled:opacity-50"
            >
              {year}학년도 전부 지우기
            </button>
          </div>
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
