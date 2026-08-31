import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Lumi } from '@/components/domain/Lumi'
import { useStore } from '@/store/useStore'

/**
 * Local accounts only — there is no server. This exists so the product has a
 * real identity boundary, a working logout, and per-learner state.
 */
export default function Auth({ mode }: { mode: 'signup' | 'login' }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const demo = params.get('demo') === '1'
  const signup = useStore((s) => s.signup)
  const login = useStore((s) => s.login)

  const [name, setName] = useState(demo ? 'Arjun' : '')
  const [email, setEmail] = useState(demo ? 'arjun@example.com' : '')
  const [error, setError] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (mode === 'login') {
      if (!login(email.trim())) {
        setError('No account with that email in this browser. Create one instead.')
        return
      }
      navigate('/today')
      return
    }
    if (!name.trim()) return setError('Tell us what to call you.')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('That does not look like an email address.')
    signup(name.trim(), email.trim(), { demo })
    navigate(demo ? '/today' : '/onboarding')
  }

  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-[var(--surface)] border-r border-[var(--border)] p-10">
        <Link to="/" className="inline-flex items-center gap-2.5 text-ink">
          <Lumi size={30} />
          <span className="text-title-3 font-semibold tracking-[-0.02em]">Lucid</span>
        </Link>
        <div className="max-w-[34rem]">
          <p className="text-title-2 text-ink text-balance">
            “You understand considerably more English than you actively use.”
          </p>
          <p className="text-body text-ink-2 mt-3 text-pretty">
            That is the sentence most of our learners recognise themselves in. The
            diagnostic finds out whether it is true of you, and by how much.
          </p>
        </div>
        <p className="text-caption text-ink-3">
          Everything is stored in this browser. Nothing is uploaded anywhere.
        </p>
      </div>

      <div className="flex flex-col">
        <div className="p-4 sm:p-6 lg:hidden">
          <Link to="/" className="inline-flex items-center gap-1.5 text-label text-ink-2 min-h-11">
            <ArrowLeft size={16} strokeWidth={1.75} />
            Back
          </Link>
        </div>
        <main className="flex-1 grid place-items-center px-4 sm:px-6 pb-10">
          <div className="w-full max-w-[26rem]">
            <h1 className="text-title-1 text-ink">
              {mode === 'signup' ? (demo ? 'Explore with sample data' : 'Create your account') : 'Welcome back'}
            </h1>
            <p className="text-body text-ink-2 mt-2 text-pretty">
              {mode === 'signup'
                ? demo
                  ? 'This loads a learner with three months of real practice history, so you can see what Lucid feels like once it knows someone.'
                  : 'Then a 15-minute diagnostic, and the rest of the product is built around what it finds.'
                : 'Accounts live in this browser only. Enter the email you signed up with.'}
            </p>

            <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
              {mode === 'signup' && (
                <Input
                  label="First name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="given-name"
                  placeholder="What should Lucid call you?"
                />
              )}
              <Input
                label="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
                error={error || undefined}
              />
              <Button type="submit" size="lg" full>
                {mode === 'signup' ? (demo ? 'Open the sample account' : 'Create account') : 'Log in'}
              </Button>
            </form>

            <p className="text-label text-ink-3 mt-6">
              {mode === 'signup' ? (
                <>
                  Already have an account?{' '}
                  <Link to="/login" className="text-[var(--primary)] hover:underline">Log in</Link>
                </>
              ) : (
                <>
                  No account yet?{' '}
                  <Link to="/signup" className="text-[var(--primary)] hover:underline">Create one</Link>
                </>
              )}
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}
