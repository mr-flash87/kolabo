import Logo from '../components/Logo'
export default function SetupNeeded() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-md text-center">
        <Logo />
        <h1 className="mt-4 text-lg font-bold">Configuration requise</h1>
        <p className="muted mt-2">Ajoutez <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_ANON_KEY</code> dans le fichier <code>.env</code>, puis relancez la compilation (<code>npm run build</code>).</p>
      </div>
    </div>
  )
}
