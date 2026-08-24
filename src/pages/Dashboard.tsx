import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/storage/StoreContext'
import { paths, type SettingData, type CalendarData } from '@/storage/types'
import { countSchoolDays } from '@/core/school-days'
import { currentSchoolYear } from '@/core/year'
import { saveSnapshot } from '@/lib/backup'
import { buildSample } from '@/lib/sample'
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
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadSample() {
    setBusy(true)
    setError('')
    try {
      const snap = buildSample()
      await saveSnapshot(store, snap, '예시 자료')
      setSetting(snap.setting)
      setCalendar(snap.calendar)
    } catch (err) {
      setError(err instanceof Error ? err.message : '예시 자료를 넣지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    Promise.all([
      store.load<SettingData>(paths.setting(year)),
      store.load<CalendarData>(paths.calendar(year)),
    ])
      .then(([s, c]) => {
        setSetting(s)
        setCalendar(c)
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : '불러오지 못했습니다')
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

        {error && (
          <p className="mb-6 rounded border border-red-400 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        {!loading && !error && !setting && (
          <div className="mb-6 rounded border border-amber-400 bg-amber-50 p-4">
            <p className="text-sm">
              아직 아무 자료도 없습니다.{' '}
              <Link to="/setup" className="font-semibold text-teal-700 underline">
                학교·학년반부터 설정하세요.
              </Link>
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                onClick={loadSample}
                disabled={busy}
                className="rounded border border-teal-600 px-4 py-1.5 text-sm
                           text-teal-700 hover:bg-teal-50 disabled:opacity-50"
              >
                {busy ? '넣는 중…' : '예시 자료로 둘러보기'}
              </button>
              <span className="text-sm text-gray-600">
                화면이 어떻게 생겼는지 먼저 보고 싶을 때 쓰세요. 나중에 지울 수 있습니다.
              </span>
            </div>
          </div>
        )}

        <section className="mb-8 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          {([1, 2] as const).map((sem) => {
            const t = calendar?.terms.find((x) => x.semester === sem)
            const schoolDays =
              t && calendar ? countSchoolDays(calendar.days, t.startDate, t.endDate) : 0
            return (
              <div key={sem} className="rounded border border-gray-300 bg-white p-4">
                <div className="font-semibold">{sem}학기</div>
                <div className="mt-1 text-gray-600">
                  {t?.startDate ? `${t.startDate} ~ ${t.endDate}` : '기간 미설정'}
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
