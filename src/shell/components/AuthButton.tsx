import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserMenu } from './UserMenu'
import { LoginModal } from './LoginModal'
import type { UserMenuUser } from './UserMenu'
import type { Locale } from './AppShell'

const BLUE = 'oklch(0.42 0.175 260)'

interface AuthButtonProps {
  user?: UserMenuUser
  locale?: Locale
  onNavigateAdmin?: () => void
  onLogout?: () => void
}

export function AuthButton({ user, locale = 'uk', onNavigateAdmin, onLogout }: AuthButtonProps) {
  const navigate = useNavigate()
  const [showLogin, setShowLogin] = useState(false)

  if (user) {
    return (
      <UserMenu
        user={user}
        locale={locale}
        onNavigateAccount={() => navigate(user.role === 'family' ? '/family-dashboard' : '/account')}
        onNavigateAdmin={user.role === 'admin' ? onNavigateAdmin : undefined}
        onLogout={onLogout}
      />
    )
  }

  return (
    <>
      <button
        onClick={() => setShowLogin(true)}
        className="px-4 py-1.5 text-xs font-bold tracking-widest uppercase rounded-full border-2 transition-all duration-150"
        style={{ borderColor: BLUE, color: BLUE }}
        onMouseEnter={e => {
          e.currentTarget.style.backgroundColor = BLUE
          e.currentTarget.style.color = 'white'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.backgroundColor = 'transparent'
          e.currentTarget.style.color = BLUE
        }}
      >
        {locale === 'uk' ? 'Увійти' : 'Sign In'}
      </button>
      {showLogin && <LoginModal locale={locale} onClose={() => setShowLogin(false)} />}
    </>
  )
}
