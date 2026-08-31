import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ToastProvider } from '@/components/ui/Toast'
import { AppShell } from '@/components/domain/AppShell'
import { applyTheme, watchSystemTheme } from '@/lib/theme'
import { useStore } from '@/store/useStore'

import Landing from '@/routes/Landing'
import Auth from '@/routes/Auth'
import Onboarding from '@/routes/Onboarding'
import Diagnostic from '@/routes/Diagnostic'
import DiagnosticResults from '@/routes/DiagnosticResults'
import Today from '@/routes/Today'
import Session from '@/routes/Session'
import Coach from '@/routes/Coach'
import Conversation from '@/routes/Conversation'
import ConversationFeedback from '@/routes/ConversationFeedback'
import Practice from '@/routes/Practice'
import SayItBetter from '@/routes/SayItBetter'
import Vocabulary from '@/routes/Vocabulary'
import Review from '@/routes/Review'
import Progress from '@/routes/Progress'
import History from '@/routes/History'
import WeeklyReportPage from '@/routes/WeeklyReport'
import CommunicationProfile from '@/routes/CommunicationProfile'
import Settings from '@/routes/Settings'
import NotFound from '@/routes/NotFound'

export default function App() {
  const hydrate = useStore((s) => s.hydrate)
  const hydrated = useStore((s) => s.hydrated)
  const theme = useStore((s) => s.data.preferences.theme)

  useEffect(() => { hydrate() }, [hydrate])
  useEffect(() => { applyTheme(theme) }, [theme])
  useEffect(() => watchSystemTheme(() => useStore.getState().data.preferences.theme), [])

  if (!hydrated) return <BootScreen />

  return (
    <ToastProvider>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signup" element={<Auth mode="signup" />} />
        <Route path="/login" element={<Auth mode="login" />} />

        <Route element={<Protected />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/diagnostic" element={<Diagnostic />} />
          <Route path="/diagnostic/results" element={<DiagnosticResults />} />
          <Route path="/session/:id" element={<Session />} />
          <Route path="/coach/:id" element={<Conversation />} />
          <Route path="/coach/:id/feedback" element={<ConversationFeedback />} />

          <Route element={<Shell />}>
            <Route path="/today" element={<Today />} />
            <Route path="/coach" element={<Coach />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/say-it-better" element={<SayItBetter />} />
            <Route path="/vocabulary" element={<Vocabulary />} />
            <Route path="/review" element={<Review />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/progress/history" element={<History />} />
            <Route path="/progress/report" element={<WeeklyReportPage />} />
            <Route path="/progress/profile" element={<CommunicationProfile />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </ToastProvider>
  )
}

import { Outlet } from 'react-router-dom'

function Shell() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}

/**
 * Route guard. Everything past sign-in requires an account, and everything past
 * onboarding requires the diagnostic — the product has nothing meaningful to
 * say about someone it has not listened to yet.
 */
function Protected() {
  const user = useStore((s) => s.data.user)
  const diagnosticDone = useStore((s) => Boolean(s.data.profile.diagnosticCompletedAt))
  const goals = useStore((s) => s.data.profile.goals.length)
  const location = useLocation()

  if (!user) return <Navigate to="/" replace />

  const onboardingRoutes = ['/onboarding', '/diagnostic']
  const isOnboarding = onboardingRoutes.some((r) => location.pathname.startsWith(r))

  if (!goals && !isOnboarding) return <Navigate to="/onboarding" replace />
  if (!diagnosticDone && !isOnboarding) return <Navigate to="/diagnostic" replace />

  return <Outlet />
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }, [pathname])
  return null
}

function BootScreen() {
  return (
    <div className="min-h-dvh grid place-items-center">
      <p className="text-body text-ink-3">Loading your profile…</p>
    </div>
  )
}
