import { supabase } from './supabase'

/** localStorage key holding {uvrCode, categoryId} captured at sign-up, used to
 *  finish creating the family row after email confirmation. */
export const FAMILY_REG_KEY = 'familyRegistration'

export interface FamilyRegistrationIntent {
  uvrCode: string
  categoryId: string
}

/**
 * Make the signed-in user a `family` and ensure they have a family_profiles row.
 * Safe to call repeatedly — it upserts the profile role and only inserts the
 * family row if one does not already exist for this user.
 */
export async function ensureFamilyRecord(
  userId: string,
  email: string,
  intent: FamilyRegistrationIntent,
): Promise<string | null> {
  // Make this account a family (authoritative — overwrites a default donor role).
  await supabase
    .from('profiles')
    .upsert({ id: userId, role: 'family', full_name: email.split('@')[0] }, { onConflict: 'id' })

  const { data: existing } = await supabase
    .from('family_profiles')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle()

  if (existing) return existing.id

  const { data: row } = await supabase
    .from('family_profiles')
    .insert({
      user_id: userId,
      email,
      uvr_code: intent.uvrCode,
      category_id: intent.categoryId,
      registration_status: 'draft',
    })
    .select('id')
    .single()

  return row?.id ?? null
}

export function saveRegistrationIntent(intent: FamilyRegistrationIntent) {
  try { localStorage.setItem(FAMILY_REG_KEY, JSON.stringify(intent)) } catch { /* ignore */ }
}

export function readRegistrationIntent(): FamilyRegistrationIntent | null {
  try {
    const raw = localStorage.getItem(FAMILY_REG_KEY)
    return raw ? JSON.parse(raw) as FamilyRegistrationIntent : null
  } catch {
    return null
  }
}

export function clearRegistrationIntent() {
  try { localStorage.removeItem(FAMILY_REG_KEY) } catch { /* ignore */ }
}
