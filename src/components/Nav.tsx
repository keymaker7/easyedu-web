import { Link } from 'react-router-dom'
import { useStoreCtx } from '@/storage/StoreContext'

const ITEMS = [
  { to: '/setup', label: '학교·학년반' },
  { to: '/setup/calendar', label: '학사일정' },
  { to: '/setup/hours', label: '시간배당' },
  { to: '/setup/split', label: '학기배분' },
  { to: '/setup/textbook', label: '교과서' },
  { to: '/backup', label: '백업' },
]

export function Nav({ title }: { title: string }) {
  const { mode, disconnect } = useStoreCtx()

  return (
    <header className="bg-gradient-to-r from-blue-600 to-blue-400 px-4 py-2 text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2">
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
        <div className="ml-auto flex items-center gap-2 text-sm">
          <span className="text-white/70">
            {mode === 'github' ? 'GitHub 저장' : '이 기기에 저장'}
          </span>
          <button
            onClick={disconnect}
            className="rounded bg-white/15 px-3 py-1 hover:bg-white/30"
          >
            연결 해제
          </button>
        </div>
      </div>
    </header>
  )
}
