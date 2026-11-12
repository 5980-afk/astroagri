import { AnimatePresence, motion } from 'framer-motion'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { BottomNav, NotificationSheet, Toast } from './components/Shell'
import { lazy, Suspense } from 'react'
import { AppStateProvider } from './state/AppState'
import { SettingsProvider } from './state/Settings'
import SettingsPage from './pages/Settings'
import FarmPage from './pages/Farm'
import DataPage from './pages/Data'
import PlansPage from './pages/Plans'
import SimulatePage from './pages/Simulate'
import CalendarPage from './pages/Calendar'

const MapEditorPage = lazy(() => import('./pages/MapEditor'))

function AnimatedRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.main
        key={location.pathname}
        className="scroll-area flex min-h-0 flex-1 flex-col"
        initial={{ opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -18 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      >
        <Routes location={location}>
          <Route path="/" element={<FarmPage />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/simulate" element={<SimulatePage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/map" element={<Suspense fallback={null}><MapEditorPage /></Suspense>} />
          <Route path="*" element={<FarmPage />} />
        </Routes>
      </motion.main>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <SettingsProvider>
    <AppStateProvider>
      <BrowserRouter>
        <div className="stage">
          <div className="phone">
            <AnimatedRoutes />
            <BottomNav />
            <NotificationSheet />
            <Toast />
          </div>
        </div>
      </BrowserRouter>
    </AppStateProvider>
    </SettingsProvider>
  )
}
