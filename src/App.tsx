import { lazy, Suspense, type ReactNode } from 'react'
import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { trackPage } from './lib/track'
import { useAuth } from './lib/auth'
import { supabaseConfigured } from './lib/supabase'
import Layout from './components/Layout'
import { PageLoader, Toaster } from './components/ui'
import { MaintenanceGate } from './components/Annonce'
import type { Role } from './lib/types'
import Landing from './pages/Landing'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import SetupNeeded from './pages/SetupNeeded'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const MediaKit = lazy(() => import('./pages/MediaKit'))
const ProfilInfluenceur = lazy(() => import('./pages/influenceur/Profil'))
const Gains = lazy(() => import('./pages/influenceur/Gains'))
const ProfilEntreprise = lazy(() => import('./pages/entreprise/Profil'))
const Recherche = lazy(() => import('./pages/entreprise/Recherche'))
const Favoris = lazy(() => import('./pages/entreprise/Favoris'))
const Campagnes = lazy(() => import('./pages/Campagnes'))
const CampagneDetail = lazy(() => import('./pages/CampagneDetail'))
const Messages = lazy(() => import('./pages/Messages'))
const Chat = lazy(() => import('./pages/Chat'))
const Commandes = lazy(() => import('./pages/Commandes'))
const CommandeDetail = lazy(() => import('./pages/CommandeDetail'))
const Admin = lazy(() => import('./pages/admin/Admin'))
const Legal = lazy(() => import('./pages/Legal'))

function Private({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { session, profile, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!session) return <Navigate to="/connexion" replace />
  if (!profile) return <PageLoader />
  if (roles && !roles.includes(profile.role)) return <Navigate to={profile.role === 'admin' ? '/admin' : '/accueil'} replace />
  return <>{children}</>
}

function Home() {
  const { session, profile, loading } = useAuth()
  if (loading) return <PageLoader />
  if (session && profile) return <Navigate to={profile.role === 'admin' ? '/admin' : '/accueil'} replace />
  return <Landing />
}

function Handle() {
  const { handle } = useParams()
  if (!handle?.startsWith('@')) return <Navigate to="/" replace />
  return <MediaKit username={handle.slice(1).toLowerCase()} />
}

function PageTracker() {
  const { pathname } = useLocation()
  useEffect(() => { const t = setTimeout(() => trackPage(pathname), 300); return () => clearTimeout(t) }, [pathname])
  return null
}

export default function App() {
  if (!supabaseConfigured) return <SetupNeeded />
  return (
    <BrowserRouter>
      <Toaster />
      <PageTracker />
      <MaintenanceGate>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/connexion" element={<Login />} />
          <Route path="/inscription" element={<Register />} />
          <Route path="/cgu" element={<Legal />} />
          <Route path="/:handle" element={<Handle />} />
          <Route element={<Private><Layout /></Private>}>
            <Route path="/accueil" element={<Dashboard />} />
            <Route path="/profil" element={<ProfilSwitch />} />
            <Route path="/gains" element={<Private roles={['influenceur']}><Gains /></Private>} />
            <Route path="/recherche" element={<Private roles={['entreprise']}><Recherche /></Private>} />
            <Route path="/favoris" element={<Private roles={['entreprise']}><Favoris /></Private>} />
            <Route path="/campagnes" element={<Campagnes />} />
            <Route path="/campagnes/:id" element={<CampagneDetail />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/messages/:id" element={<Chat />} />
            <Route path="/commandes" element={<Commandes />} />
            <Route path="/commandes/:id" element={<CommandeDetail />} />
            <Route path="/admin" element={<Private roles={['admin']}><Admin /></Private>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      </MaintenanceGate>
    </BrowserRouter>
  )
}

function ProfilSwitch() {
  const { profile } = useAuth()
  return profile?.role === 'entreprise' ? <ProfilEntreprise /> : <ProfilInfluenceur />
}
