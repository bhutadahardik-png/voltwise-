import { HashRouter, Route, Routes } from 'react-router-dom'
import { useCallback, useState } from 'react'
import { StoreProvider } from './state/StoreContext'
import { AuthProvider, useAuth } from './state/AuthContext'
import Splash from './pages/Splash'
import AuthPage from './pages/AuthPage'
import AppLayout from './layout/AppLayout'
import Overview from './pages/Overview'
import UploadBill from './pages/UploadBill'
import MyBills from './pages/MyBills'
import BillComparison from './pages/BillComparison'
import Analytics from './pages/Analytics'
import Anomalies from './pages/Anomalies'
import Prediction from './pages/Prediction'
import Tariffs from './pages/Tariffs'
import Recommendations from './pages/Recommendations'
import ApplianceAnalyzer from './pages/ApplianceAnalyzer'
import SettingsPage from './pages/SettingsPage'
import PowerGame from './pages/PowerGame'
import ChampionshipPage from './components/Championship'
import { LangProvider } from './i18n'

function Gate() {
  const { user, ready } = useAuth()
  const [splash, setSplash] = useState(true)
  const done = useCallback(() => setSplash(false), [])
  if (splash) return <Splash onDone={done} />
  if (!ready) return null
  if (!user) return <AuthPage />
  return (
    <StoreProvider key={user.id} userId={user.id} userName={user.name}>
      <HashRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Overview />} />
            <Route path="upload" element={<UploadBill />} />
            <Route path="bills" element={<MyBills />} />
            <Route path="compare" element={<BillComparison />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="anomalies" element={<Anomalies />} />
            <Route path="prediction" element={<Prediction />} />
            <Route path="tariffs" element={<Tariffs />} />
            <Route path="recommendations" element={<Recommendations />} />
            <Route path="appliances" element={<ApplianceAnalyzer />} />
            <Route path="rank" element={<ChampionshipPage />} />
            <Route path="game" element={<PowerGame />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Overview />} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
  )
}

export default function App() {
  return <LangProvider><AuthProvider><Gate /></AuthProvider></LangProvider>
}
