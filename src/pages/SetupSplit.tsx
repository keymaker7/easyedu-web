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
      .catch((err: unknown) => {
        setMessage(err instanceof Error ? err.message : '불러오지 못했습니다')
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
