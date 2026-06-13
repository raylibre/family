import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AppShell } from '../shell/components/AppShell'
import { useAuth } from '../hooks/useAuth'
import { FamilyRegistrationAndProfiles } from '../sections/family-registration-and-profiles/components/FamilyRegistrationAndProfiles'
import { ensureFamilyRecord, saveRegistrationIntent, clearRegistrationIntent } from '../lib/family'
import type { Locale, RegistrationResult } from '@/../product/sections/family-registration-and-profiles/types'
import data from '@/../product/sections/family-registration-and-profiles/data.json'

export function FamilyRegistrationRoute() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [locale, setLocale] = useState<Locale>('uk')

  async function handleRegister(
    email: string,
    password: string,
    uvrCode: string,
    categoryId: string,
  ): Promise<RegistrationResult> {
    const { data: signUp, error } = await supabase.auth.signUp({ email, password })
    if (error) return { ok: false, error: error.message }

    // Persist the intent so we can finish creating the row after email confirmation.
    saveRegistrationIntent({ uvrCode, categoryId })

    if (!signUp.session || !signUp.user) {
      return { ok: true, needsConfirmation: true }
    }

    await ensureFamilyRecord(signUp.user.id, email, { uvrCode, categoryId })
    clearRegistrationIntent()
    navigate('/family-dashboard')
    return { ok: true }
  }

  return (
    <AppShell
      locale={locale}
      onLocaleChange={setLocale}
      onNavigateHome={() => navigate('/')}
      user={user ?? undefined}
      onLogout={signOut}
    >
      <FamilyRegistrationAndProfiles
        categories={data.categories}
        uvrInfo={data.uvrInfo}
        content={data.content}
        locale={locale}
        onRegister={handleRegister}
        onNavigateToUVR={() => window.open(data.uvrInfo.url, '_blank')}
        onLocaleChange={setLocale}
      />
    </AppShell>
  )
}
