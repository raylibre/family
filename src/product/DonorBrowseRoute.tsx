import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AppShell } from '../shell/components/AppShell'
import { DonorBrowseAndConnect } from '../sections/donor-browse-and-connect/components/DonorBrowseAndConnect'
import { useAuth } from '../hooks/useAuth'
import { mapProfileToFamily } from '../lib/familyMapper'
import data from '@/../product/sections/donor-browse-and-connect/data.json'
import type { Locale } from '../shell/components/AppShell'
import type { Family, DonorCategory } from '@/../product/sections/donor-browse-and-connect/types'

const BLUE = 'oklch(0.42 0.175 260)'

export function DonorBrowseRoute() {
  const navigate = useNavigate()
  const [locale, setLocale] = useState<Locale>('uk')
  const { user, signOut } = useAuth()
  const [families, setFamilies] = useState<Family[]>(data.families as Family[])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadFamilies()
  }, [])

  async function loadFamilies() {
    setLoading(true)
    setError(null)
    try {
      const [profilesResult, donationsResult] = await Promise.all([
        supabase
          .from('family_profiles')
          .select('*')
          .eq('registration_status', 'approved')
          .eq('cv_submitted', true),
        supabase
          .from('donations')
          .select('family_id, amount')
          .eq('status', 'approved')
          .gte('created_at', startOfMonth()),
      ])

      if (profilesResult.error) throw profilesResult.error
      if (donationsResult.error) throw donationsResult.error

      const profiles = profilesResult.data ?? []
      const approvedDonations = donationsResult.data ?? []

      const fundedByFamily: Record<string, number> = {}
      for (const d of approvedDonations) {
        fundedByFamily[d.family_id] = (fundedByFamily[d.family_id] ?? 0) + d.amount
      }

      if (profiles.length === 0) {
        // No approved families yet — keep the sample data fallback
        setFamilies(data.families as Family[])
      } else {
        const categories = data.categories as DonorCategory[]
        setFamilies(profiles.map(p =>
          mapProfileToFamily(p, { categories, funded: fundedByFamily[p.id] ?? 0 }),
        ))
      }
    } catch {
      setFamilies(data.families as Family[])
    } finally {
      setLoading(false)
    }
  }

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
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadFamilies} />
      ) : (
        <DonorBrowseAndConnect
          categories={data.categories}
          families={families}
          content={data.content}
          locale={locale}
          donorEmail={user?.email ?? undefined}
          onDonate={handleDonate}
        />
      )}
    </AppShell>
  )
}

function startOfMonth(): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
}

function LoadingState() {
  return (
    <div
      className="flex flex-col items-center justify-center gap-4 py-32"
      style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}
    >
      <div
        className="w-10 h-10 rounded-full border-4 animate-spin"
        style={{ borderColor: `${BLUE}30`, borderTopColor: BLUE }}
      />
      <p className="text-sm font-medium" style={{ color: 'oklch(0.55 0.07 258)' }}>
        Завантаження сімей…
      </p>
    </div>
  )
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-4 py-32 text-center px-4"
      style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}
    >
      <p className="text-sm font-medium" style={{ color: 'oklch(0.55 0.07 258)' }}>{message}</p>
      <button
        onClick={onRetry}
        className="px-6 py-2.5 rounded-full text-sm font-bold text-white transition-all"
        style={{ backgroundColor: BLUE }}
        onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'oklch(0.30 0.14 260)' }}
        onMouseLeave={e => { e.currentTarget.style.backgroundColor = BLUE }}
      >
        Спробувати знову
      </button>
    </div>
  )
}

