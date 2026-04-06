import { useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useUserProfileStore } from './store/userProfile'
import ErrorBoundary from './components/ErrorBoundary'
import Auth from './pages/Auth'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Session from './pages/Session'

function App() {
  const { initAuth, isLoadingAuth, isAuthenticated, profile, isLoadingProfile } = useUserProfileStore()
  const didInit = useRef(false)

  useEffect(() => {
    // Garante que initAuth só é chamado UMA vez, independente de re-renders
    if (didInit.current) return
    didInit.current = true
    initAuth()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-center">
          <div className="text-5xl mb-4">🎓</div>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Carregando EnglishAI...</p>
        </div>
      </div>
    )
  }

  return (
    <ErrorBoundary>
    <BrowserRouter>
      <Routes>
        {/* Público */}
        <Route
          path="/"
          element={
            isAuthenticated
              ? <Navigate to="/dashboard" replace />
              : <Auth />
          }
        />

        {/* Protegidas */}
        <Route
          path="/onboarding"
          element={
            isAuthenticated
              ? <Onboarding />
              : <Navigate to="/" replace />
          }
        />
        <Route
          path="/dashboard"
          element={
            isAuthenticated
              ? (isLoadingProfile
                  ? <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
                      <div className="text-center">
                        <div className="text-4xl mb-3">🎓</div>
                        <p className="text-slate-500 dark:text-slate-400 text-sm">Carregando perfil...</p>
                      </div>
                    </div>
                  : profile && profile.weak_areas?.length === 0 && profile.strong_areas?.length === 0
                    ? <Navigate to="/onboarding" replace />
                    : <Dashboard />)
              : <Navigate to="/" replace />
          }
        />
        <Route
          path="/session"
          element={
            isAuthenticated
              ? <Session />
              : <Navigate to="/" replace />
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
