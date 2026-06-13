import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { readRegistrationIntent } from '../lib/family'
import type { UserMenuUser } from '../shell/components/UserMenu'

interface AuthState {
  user: UserMenuUser | null
  loading: boolean
}

export function useAuth(): AuthState & { signOut: () => Promise<void> } {
  const [state, setState] = useState<AuthState>({ user: null, loading: true })

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        fetchProfile(session.user)
      } else {
        setState({ user: null, loading: false })
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        fetchProfile(session.user)
      } else {
        setState({ user: null, loading: false })
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function fetchProfile(authUser: User) {
    const email = authUser.email
    const { data } = await supabase
      .from('profiles')
      .select('full_name, role, avatar_url')
      .eq('id', authUser.id)
      .single()

    if (data) {
      setState({
        user: {
          name: data.full_name || email?.split('@')[0] || 'User',
          email,
          role: data.role as UserMenuUser['role'],
          avatarUrl: data.avatar_url ?? undefined,
        },
        loading: false,
      })
      return
    }

    // No profile row yet (first email sign-up or Google sign-in) → create the
    // profile. A pending family registration intent means this is a family
    // finishing sign-up after email confirmation; otherwise default to donor.
    const meta = authUser.user_metadata ?? {}
    const fullName: string =
      meta.full_name || meta.name || email?.split('@')[0] || 'User'
    const avatarUrl: string | undefined = meta.avatar_url || meta.picture || undefined
    const role: UserMenuUser['role'] = readRegistrationIntent() ? 'family' : 'donor'

    await supabase
      .from('profiles')
      .insert({ id: authUser.id, full_name: fullName, role, avatar_url: avatarUrl ?? null })

    setState({
      user: { name: fullName, email, role, avatarUrl },
      loading: false,
    })
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  return { ...state, signOut }
}
