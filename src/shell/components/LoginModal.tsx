import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Locale } from './AppShell'

const BLUE      = 'oklch(0.42 0.175 260)'
const BLUE_DEEP = 'oklch(0.30 0.14 260)'
const GOLD      = 'oklch(0.83 0.18 88)'
const NAVY      = 'oklch(0.18 0.055 261)'
const BORDER    = 'oklch(0.87 0.03 258)'
const MUTED     = 'oklch(0.55 0.07 258)'
const CORAL     = 'oklch(0.68 0.20 24)'

type Audience = 'donor' | 'family'
type Mode = 'signin' | 'signup'

interface LoginModalProps {
  onClose: () => void
  locale?: Locale
  /** Which switcher tab to open on first render */
  initialAudience?: Audience
}

const T = {
  uk: {
    donor: 'Донатер',
    family: 'Родина',
    signin: 'Вхід',
    signup: 'Реєстрація',
    email: 'Електронна пошта',
    password: 'Пароль',
    submitSignin: 'Увійти',
    submitSignup: 'Зареєструватися',
    loading: 'Зачекайте…',
    or: 'або',
    google: 'Продовжити з Google',
    familyHint: 'Якщо ваша родина вже зареєстрована — увійдіть. Нова родина реєструється через код УВР.',
    registerFamily: 'Зареєструвати родину',
    checkEmail: 'Перевірте пошту, щоб підтвердити реєстрацію.',
    donorTagline: 'Підтримуйте родини та слідкуйте за своєю допомогою.',
  },
  en: {
    donor: 'Donor',
    family: 'Family',
    signin: 'Sign in',
    signup: 'Sign up',
    email: 'Email',
    password: 'Password',
    submitSignin: 'Sign in',
    submitSignup: 'Create account',
    loading: 'Please wait…',
    or: 'or',
    google: 'Continue with Google',
    familyHint: 'Already registered? Sign in. New families register via the UVR code.',
    registerFamily: 'Register your family',
    checkEmail: 'Check your email to confirm your registration.',
    donorTagline: 'Support families and track the help you give.',
  },
}

export function LoginModal({ onClose, locale = 'uk', initialAudience = 'donor' }: LoginModalProps) {
  const navigate = useNavigate()
  const t = T[locale]

  const [audience, setAudience] = useState<Audience>(initialAudience)
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setInfo(null)

    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setError(error.message)
        setLoading(false)
        return
      }
      // Email confirmation may be required — no active session yet.
      if (!data.session) {
        setInfo(t.checkEmail)
        setLoading(false)
        return
      }
      onClose()
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }
    onClose()
  }

  async function handleGoogle() {
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
    // On success the browser redirects to Google and back; useAuth finalizes the session.
  }

  function goRegisterFamily() {
    onClose()
    navigate('/register')
  }

  const isDonor = audience === 'donor'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-7"
        style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Audience switcher */}
        <div
          className="flex p-1 rounded-full mb-6"
          style={{ backgroundColor: 'oklch(0.95 0.02 258)' }}
        >
          {(['donor', 'family'] as Audience[]).map(a => {
            const active = audience === a
            return (
              <button
                key={a}
                onClick={() => { setAudience(a); setMode('signin'); setError(null); setInfo(null) }}
                className="flex-1 py-2 rounded-full text-sm font-bold transition-all duration-150"
                style={{
                  backgroundColor: active ? (a === 'donor' ? BLUE : GOLD) : 'transparent',
                  color: active ? (a === 'donor' ? 'white' : NAVY) : MUTED,
                }}
              >
                {a === 'donor' ? t.donor : t.family}
              </button>
            )
          })}
        </div>

        {/* Sign in / Sign up toggle (donor has both; family sign-in only) */}
        {isDonor && (
          <div className="flex gap-4 mb-5 text-sm font-bold">
            {(['signin', 'signup'] as Mode[]).map(m => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(null); setInfo(null) }}
                className="pb-1 transition-colors"
                style={{
                  color: mode === m ? NAVY : MUTED,
                  borderBottom: mode === m ? `2px solid ${BLUE}` : '2px solid transparent',
                }}
              >
                {m === 'signin' ? t.signin : t.signup}
              </button>
            ))}
          </div>
        )}

        <p className="text-xs mb-4" style={{ color: MUTED }}>
          {isDonor ? t.donorTagline : t.familyHint}
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: NAVY }}>
              {t.email}
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoFocus
              className="w-full px-3 py-2.5 rounded-xl text-sm border-2 outline-none transition-colors"
              style={{ borderColor: BORDER, color: NAVY }}
              onFocus={e => { e.currentTarget.style.borderColor = BLUE }}
              onBlur={e => { e.currentTarget.style.borderColor = BORDER }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: NAVY }}>
              {t.password}
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full px-3 py-2.5 rounded-xl text-sm border-2 outline-none transition-colors"
              style={{ borderColor: BORDER, color: NAVY }}
              onFocus={e => { e.currentTarget.style.borderColor = BLUE }}
              onBlur={e => { e.currentTarget.style.borderColor = BORDER }}
            />
          </div>

          {error && (
            <p className="text-sm" style={{ color: CORAL }}>{error}</p>
          )}
          {info && (
            <p className="text-sm" style={{ color: 'oklch(0.45 0.14 155)' }}>{info}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full text-sm font-black text-white mt-1 transition-colors"
            style={{ backgroundColor: loading ? MUTED : BLUE }}
            onMouseEnter={e => { if (!loading) e.currentTarget.style.backgroundColor = BLUE_DEEP }}
            onMouseLeave={e => { if (!loading) e.currentTarget.style.backgroundColor = BLUE }}
          >
            {loading
              ? t.loading
              : mode === 'signup' ? t.submitSignup : t.submitSignin}
          </button>
        </form>

        {isDonor ? (
          <>
            <div className="flex items-center gap-3 my-4">
              <div className="h-px flex-1" style={{ backgroundColor: BORDER }} />
              <span className="text-xs" style={{ color: MUTED }}>{t.or}</span>
              <div className="h-px flex-1" style={{ backgroundColor: BORDER }} />
            </div>
            <button
              type="button"
              onClick={handleGoogle}
              className="w-full py-2.5 rounded-full text-sm font-bold flex items-center justify-center gap-2.5 border-2 transition-colors"
              style={{ borderColor: BORDER, color: NAVY }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'oklch(0.97 0.005 75)' }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent' }}
            >
              <GoogleIcon />
              {t.google}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={goRegisterFamily}
            className="w-full mt-4 py-2.5 rounded-full text-sm font-bold transition-colors"
            style={{ backgroundColor: GOLD, color: NAVY }}
            onMouseEnter={e => { e.currentTarget.style.opacity = '0.88' }}
            onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}
          >
            {t.registerFamily}
          </button>
        )}
      </div>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0012 23z"/>
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 010-4.22V7.05H2.18a11 11 0 000 9.9l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
    </svg>
  )
}
