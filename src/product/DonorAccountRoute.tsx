import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AppShell } from '../shell/components/AppShell'
import { useAuth } from '../hooks/useAuth'
import { DonorAccount } from '../sections/donor-account/components/DonorAccount'
import type { DonationItem } from '../sections/donor-account/components/DonorAccount'
import type { Locale } from '../shell/components/AppShell'

const BLUE = 'oklch(0.42 0.175 260)'

export function DonorAccountRoute() {
  const navigate = useNavigate()
  const [locale, setLocale] = useState<Locale>('uk')
  const { user, loading: authLoading, signOut } = useAuth()
  const [items, setItems] = useState<DonationItem[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (email: string) => {
    setLoading(true)
    const { data: donations } = await supabase
      .from('donations')
      .select('id, family_id, amount, currency, status, created_at')
      .eq('donor_email', email)
      .order('created_at', { ascending: false })

    const list = donations ?? []
    const ids = [...new Set(list.map(d => d.family_id))]
    const famMap: Record<string, { family_name: string | null; photo_url: string | null; category_id: string | null }> = {}
    if (ids.length) {
      const { data: fams } = await supabase
        .from('family_profiles')
        .select('id, family_name, photo_url, category_id')
        .in('id', ids)
      for (const f of fams ?? []) famMap[f.id] = f
    }

    setItems(list.map(d => ({
      id: d.id,
      familyId: d.family_id,
      familyName: famMap[d.family_id]?.family_name ?? (locale === 'uk' ? 'Родина' : 'Family'),
      familyPhoto: famMap[d.family_id]?.photo_url ?? undefined,
      categoryId: famMap[d.family_id]?.category_id ?? undefined,
      amount: d.amount,
      currency: d.currency ?? 'USD',
      status: d.status,
      createdAt: d.created_at,
    })))
    setLoading(false)
  }, [locale])

  useEffect(() => {
    if (authLoading) return
    if (user?.email) load(user.email)
    else setLoading(false)
  }, [authLoading, user?.email, load])

  return (
    <AppShell
      locale={locale}
      onLocaleChange={setLocale}
      onNavigateHome={() => navigate('/')}
      onNavigateAdmin={() => navigate('/admin')}
      user={user ?? undefined}
      onLogout={signOut}
    >
      {authLoading || loading ? (
        <Spinner />
      ) : !user ? (
        <SignInPrompt locale={locale} />
      ) : (
        <DonorAccount
          locale={locale}
          donorName={user.name}
          items={items}
          onOpenFamily={id => navigate(`/family/${id}`)}
        />
      )}
    </AppShell>
  )
}

function Spinner() {
  return (
    <div className="flex items-center justify-center py-32">
      <div className="w-10 h-10 rounded-full border-4 animate-spin" style={{ borderColor: `${BLUE}30`, borderTopColor: BLUE }} />
    </div>
  )
}

function SignInPrompt({ locale }: { locale: Locale }) {
  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <p className="text-base font-semibold" style={{ color: 'oklch(0.35 0.055 261)' }}>
        {locale === 'uk'
          ? 'Увійдіть, щоб переглянути свій кабінет та історію допомоги.'
          : 'Sign in to view your cabinet and support history.'}
      </p>
      <p className="text-sm mt-2" style={{ color: 'oklch(0.55 0.07 258)' }}>
        {locale === 'uk'
          ? 'Натисніть «Увійти» у верхньому правому куті.'
          : 'Use the “Sign In” button in the top-right corner.'}
      </p>
    </div>
  )
}
