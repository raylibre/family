import { useState, useEffect } from 'react'
import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AppShell } from '../shell/components/AppShell'
import { FamilyProfilePage } from '../sections/donor-browse-and-connect/components/FamilyProfilePage'
import { useAuth } from '../hooks/useAuth'
import { mapProfileToFamily } from '../lib/familyMapper'
import data from '@/../product/sections/donor-browse-and-connect/data.json'
import type { Locale } from '../shell/components/AppShell'
import type { Family, DonorCategory } from '@/../product/sections/donor-browse-and-connect/types'

function startOfMonth(): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
}

export function FamilyProfileRoute() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [locale, setLocale] = useState<Locale>('uk')

  // Use family passed via navigation state if available, otherwise fall back to JSON
  const stateFamily = (location.state as { family?: Family })?.family
  const stateCategories = (location.state as { categories?: DonorCategory[] })?.categories

  const categories: DonorCategory[] = stateCategories ?? (data.categories as DonorCategory[])
  const [fetched, setFetched] = useState<Family | undefined>(undefined)

  useEffect(() => {
    if (stateFamily || !id) return
    let active = true
    ;(async () => {
      const [{ data: row }, { data: donations }] = await Promise.all([
        supabase.from('family_profiles').select('*').eq('id', id).maybeSingle(),
        supabase.from('donations').select('amount').eq('family_id', id).eq('status', 'approved').gte('created_at', startOfMonth()),
      ])
      if (!active || !row) return
      const funded = (donations ?? []).reduce((s, d) => s + (d.amount ?? 0), 0)
      setFetched(mapProfileToFamily(row, { categories, funded }))
    })()
    return () => { active = false }
  }, [id, stateFamily, categories])

  const family: Family | undefined =
    stateFamily ?? fetched ?? (data.families as Family[]).find(f => f.id === id)

  async function handleDonate(familyId: string, amount: number, note?: string, method?: string) {
    await supabase.from('donations').insert({
      family_id: familyId,
      amount,
      note: note ?? null,
      method: method ?? null,
      currency: 'USD',
      status: 'pending',
      donor_email: user?.email ?? null,
    })
  }

  return (
    <AppShell
      locale={locale}
      onLocaleChange={setLocale}
      onNavigateHome={() => navigate('/')}
      onNavigateAdmin={() => navigate('/admin')}
      user={user ?? undefined}
      onLogout={signOut}
    >
      {!family ? (
        <NotFound onBack={() => navigate('/browse')} locale={locale} />
      ) : (
        <FamilyProfilePage
          family={family}
          categories={categories}
          locale={locale}
          donorEmail={user?.email ?? undefined}
          onBack={() => navigate('/browse')}
          onDonate={handleDonate}
        />
      )}
    </AppShell>
  )
}

function NotFound({ onBack, locale }: { onBack: () => void; locale: Locale }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-4 py-32 text-center px-4"
      style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}
    >
      <p className="text-sm font-medium" style={{ color: 'oklch(0.55 0.07 258)' }}>
        {locale === 'uk' ? "Сім'ю не знайдено." : 'Family not found.'}
      </p>
      <button
        onClick={onBack}
        className="px-6 py-2.5 rounded-full text-sm font-bold text-white transition-all"
        style={{ backgroundColor: 'oklch(0.42 0.175 260)' }}
      >
        {locale === 'uk' ? '← Назад до сімей' : '← Back to families'}
      </button>
    </div>
  )
}
