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

/** 셀 테두리. border-separate라 오른쪽·아래만 그린다 */
const CELL = 'border-r border-b border-gray-400 px-2 py-1 text-center'
/** 세 자리 시수가 잘리지 않을 최소 너비 */
const NUM_CELL = 'min-w-[3.25rem]'
/** 왼쪽 고정 — 가로 스크롤해도 행 이름이 남는다 */
const LABEL = 'sticky left-0 z-20 whitespace-nowrap text-left'
/** 오른쪽 고정 — 총계는 항상 보여야 한다 (원본도 오른쪽 끝 노란 칸) */
const TOTAL = 'sticky right-0 z-20 whitespace-nowrap'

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
      .catch((err: unknown) => {
        setMessage(err instanceof Error ? err.message : '불러오지 못했습니다')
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
            {/*
              border-collapse 대신 border-separate를 쓰는 이유:
              collapse 상태에서는 sticky 셀의 테두리가 사라진다.
              spacing을 0으로 두고 셀마다 오른쪽·아래 테두리만 그린다.
            */}
            <div className="overflow-x-auto border-t border-l border-gray-400">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <thead>
                  <tr className="bg-blue-100">
                    <th className={`${LABEL} ${CELL} bg-blue-100 text-left`}>구분 - 과목</th>
                    {computed.map((r) => (
                      <th key={r.subjectCode} className={`${CELL} ${NUM_CELL} px-1 py-1 font-normal`}>
                        {r.subject}
                      </th>
                    ))}
                    <th className={`${TOTAL} ${CELL} bg-yellow-100`}>총계</th>
                  </tr>
                </thead>
                <tbody>
                  {(['standard', 'planned'] as const).map((field) => (
                    <tr key={field}>
                      <td className={`${LABEL} ${CELL} bg-blue-50`}>
                        {field === 'standard' ? '기준시수' : '편성시수'}
                      </td>
                      {rows.map((r) => (
                        <td key={r.subjectCode} className={`${CELL} ${NUM_CELL} bg-white p-0`}>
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
                      <td className={`${TOTAL} ${CELL} bg-yellow-100 font-bold`}>
                        {field === 'standard' ? total.standard : total.planned}
                      </td>
                    </tr>
                  ))}

                  <tr>
                    <td className={`${LABEL} ${CELL} bg-blue-50`}>증감시수</td>
                    {computed.map((r) => (
                      <td
                        key={r.subjectCode}
                        className={`${CELL} ${NUM_CELL} bg-white px-1 py-1 text-center font-semibold ${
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
                    <td className={`${TOTAL} ${CELL} bg-yellow-100 font-bold`}>
                      {total.diff}
                    </td>
                  </tr>

                  <tr>
                    <td className={`${LABEL} ${CELL} bg-blue-50`}>증감비율</td>
                    {computed.map((r) => (
                      <td
                        key={r.subjectCode}
                        className={`${CELL} ${NUM_CELL} bg-white px-1 py-1 text-center text-gray-500`}
                      >
                        {r.rate}%
                      </td>
                    ))}
                    <td className={`${TOTAL} ${CELL} bg-yellow-100`}>{total.rate}%</td>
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
