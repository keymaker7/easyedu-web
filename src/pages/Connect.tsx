import { useState, type FormEvent } from 'react'
import { GitHubStore } from '@/storage/github'
import { useStoreCtx } from '@/storage/StoreContext'

const INPUT =
  'w-full rounded border border-gray-300 px-3 py-2 focus:border-teal-500 focus:outline-none'

export function Connect() {
  const { connectGitHub, useLocal } = useStoreCtx()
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
      connectGitHub({ owner, repo, token })
    } catch (err) {
      setError(err instanceof Error ? err.message : '연결하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main
      className="flex min-h-screen items-center justify-center
                 bg-gradient-to-br from-teal-400 to-emerald-300 p-4"
    >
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
