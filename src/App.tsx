import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { StoreProvider, useStoreCtx } from '@/storage/StoreContext'
import { Connect } from '@/pages/Connect'
import { Dashboard } from '@/pages/Dashboard'
import { SetupSchool } from '@/pages/SetupSchool'
import { SetupCalendar } from '@/pages/SetupCalendar'
import { SetupHours } from '@/pages/SetupHours'
import { SetupSplit } from '@/pages/SetupSplit'
import { SetupTextbook } from '@/pages/SetupTextbook'
import { Backup } from '@/pages/Backup'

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
      <Route path="/backup" element={<Backup />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <StoreProvider>
      {/*
        HashRouter를 쓰는 이유 두 가지.
        1. GitHub Pages는 SPA 라우팅(서버 리라이트)을 지원하지 않는다.
        2. 오프라인 단일 HTML은 file:// 로 열리는데, BrowserRouter는
           /setup을 file:///C:/setup으로 해석해 실패한다.
      */}
      <HashRouter>
        <Routed />
      </HashRouter>
    </StoreProvider>
  )
}
