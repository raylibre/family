import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AppShell } from '../shell/components/AppShell'
import { useAuth } from '../hooks/useAuth'
import { FamilyProfileEditor } from '../sections/family-dashboard/components/FamilyProfileEditor'
import type { FamilyFormData } from '../sections/family-dashboard/components/FamilyProfileEditor'
import { ensureFamilyRecord, readRegistrationIntent, clearRegistrationIntent } from '../lib/family'
import data from '@/../product/sections/donor-browse-and-connect/data.json'
import type { Locale } from '../shell/components/AppShell'

const BLUE = 'oklch(0.42 0.175 260)'
const uid = () => Math.random().toString(36).slice(2, 9)

interface FamilyRow {
  id: string
  user_id: string | null
  category_id: string
  registration_status: string
  rejection_note: string | null
  family_name: string | null
  story: string | null
  story_uk: string | null
  story_en: string | null
  member_status: string | null
  member_name: string | null
  member_rank: string | null
  member_bio: string | null
  member_birthday: string | null
  member_event_date: string | null
  children: { id?: string; name?: string; birthday?: string; age?: string }[] | null
  family_members: { id?: string; name?: string; relation?: string; birthday?: string }[] | null
  selected_needs: string[] | null
  custom_need: string | null
  gallery_photos: string[] | null
  photo_url: string | null
  documents: { name: string; path: string }[] | null
  payment_methods: { type: string; value: string; label?: string }[] | null
  whatsapp: string | null
  signal: string | null
  viber: string | null
}

function rowToForm(row: FamilyRow): FamilyFormData {
  return {
    familyName: row.family_name ?? '',
    storyUk: row.story_uk ?? row.story ?? '',
    storyEn: row.story_en ?? '',
    memberStatus: row.member_status ?? '',
    memberName: row.member_name ?? '',
    memberRank: row.member_rank ?? '',
    memberBio: row.member_bio ?? '',
    memberBirthday: row.member_birthday ?? '',
    memberEventDate: row.member_event_date ?? '',
    children: (row.children ?? []).map(c => ({ id: c.id ?? uid(), name: c.name ?? '', birthday: c.birthday ?? '' })),
    familyMembers: (row.family_members ?? []).map(m => ({ id: m.id ?? uid(), name: m.name ?? '', relation: m.relation ?? '', birthday: m.birthday ?? '' })),
    selectedNeeds: row.selected_needs ?? [],
    customNeed: row.custom_need ?? '',
    galleryPhotos: row.gallery_photos ?? (row.photo_url ? [row.photo_url] : []),
    documents: row.documents ?? [],
    paymentMethods: (row.payment_methods ?? []).map(p => ({ id: uid(), type: p.type, value: p.value, label: p.label ?? '' })),
    whatsapp: row.whatsapp ?? '',
    signal: row.signal ?? '',
    viber: row.viber ?? '',
  }
}

function formToRow(d: FamilyFormData) {
  return {
    family_name: d.familyName,
    story_uk: d.storyUk,
    story_en: d.storyEn,
    story: d.storyUk, // legacy single-column mirror
    member_status: d.memberStatus || null,
    member_name: d.memberName,
    member_rank: d.memberRank,
    member_bio: d.memberBio,
    member_birthday: d.memberBirthday || null,
    member_event_date: d.memberEventDate || null,
    children: d.children.map(c => ({ id: c.id, name: c.name, birthday: c.birthday })),
    family_members: d.familyMembers.map(m => ({ id: m.id, name: m.name, relation: m.relation, birthday: m.birthday })),
    selected_needs: d.selectedNeeds,
    custom_need: d.customNeed,
    gallery_photos: d.galleryPhotos,
    photo_url: d.galleryPhotos[0] ?? null,
    documents: d.documents,
    payment_methods: d.paymentMethods.filter(p => p.value.trim()).map(p => ({ type: p.type, value: p.value.trim(), label: p.label })),
    whatsapp: d.whatsapp || null,
    signal: d.signal || null,
    viber: d.viber || null,
    updated_at: new Date().toISOString(),
  }
}

export function FamilyDashboardRoute() {
  const navigate = useNavigate()
  const [locale, setLocale] = useState<Locale>('uk')
  const { user, loading: authLoading, signOut } = useAuth()
  const [row, setRow] = useState<FamilyRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const { data: auth } = await supabase.auth.getUser()
    const authUser = auth.user
    if (!authUser) { setLoading(false); return }
    setUserId(authUser.id)

    let { data: found } = await supabase
      .from('family_profiles')
      .select('*')
      .eq('user_id', authUser.id)
      .maybeSingle()

    // Post email-confirmation: finish creating the row from the saved intent.
    if (!found) {
      const intent = readRegistrationIntent()
      if (intent) {
        await ensureFamilyRecord(authUser.id, authUser.email ?? '', intent)
        clearRegistrationIntent()
        const retry = await supabase.from('family_profiles').select('*').eq('user_id', authUser.id).maybeSingle()
        found = retry.data
      }
    }

    setRow((found as FamilyRow) ?? null)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (user) load()
    else setLoading(false)
  }, [authLoading, user, load])

  async function uploadPhotos(files: File[]): Promise<string[]> {
    if (!row) return []
    const urls: string[] = []
    for (const file of files) {
      const ext = file.name.split('.').pop() ?? 'jpg'
      const path = `${row.id}/gallery/${Date.now()}-${uid()}.${ext}`
      const { error } = await supabase.storage.from('family-photos').upload(path, file, { upsert: true })
      if (!error) {
        const { data: pub } = supabase.storage.from('family-photos').getPublicUrl(path)
        urls.push(pub.publicUrl)
      }
    }
    return urls
  }

  async function uploadDocuments(files: File[]): Promise<{ name: string; path: string }[]> {
    if (!userId) return []
    const out: { name: string; path: string }[] = []
    for (const file of files) {
      const safe = file.name.replace(/[^\w.-]+/g, '_')
      const path = `${userId}/documents/${Date.now()}-${safe}`
      const { error } = await supabase.storage.from('family-documents').upload(path, file, { upsert: false })
      if (!error) out.push({ name: file.name, path })
    }
    return out
  }

  async function openDocument(path: string): Promise<string | null> {
    const { data } = await supabase.storage.from('family-documents').createSignedUrl(path, 120)
    return data?.signedUrl ?? null
  }

  async function saveDraft(d: FamilyFormData) {
    if (!row) return
    setSaving(true)
    const { data: updated } = await supabase
      .from('family_profiles')
      .update(formToRow(d))
      .eq('id', row.id)
      .select('*')
      .single()
    if (updated) setRow(updated as FamilyRow)
    setSaving(false)
  }

  async function submitForReview(d: FamilyFormData): Promise<{ ok: boolean; error?: string }> {
    if (!row) return { ok: false, error: 'No profile' }
    setSaving(true)
    const { data: updated, error } = await supabase
      .from('family_profiles')
      .update({ ...formToRow(d), registration_status: 'pending', cv_submitted: true, rejection_note: null })
      .eq('id', row.id)
      .select('*')
      .single()
    setSaving(false)
    if (error) return { ok: false, error: error.message }
    if (updated) setRow(updated as FamilyRow)
    return { ok: true }
  }

  const category = row ? data.categories.find(c => c.id === row.category_id) : undefined

  return (
    <AppShell
      locale={locale}
      onLocaleChange={setLocale}
      onNavigateHome={() => navigate('/')}
      user={user ?? undefined}
      onLogout={signOut}
    >
      {authLoading || loading ? (
        <Spinner />
      ) : !user ? (
        <Prompt locale={locale} kind="signin" />
      ) : !row ? (
        <Prompt locale={locale} kind="register" onRegister={() => navigate('/register')} />
      ) : (
        <FamilyProfileEditor
          locale={locale}
          initial={rowToForm(row)}
          status={row.registration_status}
          rejectionNote={row.rejection_note ?? undefined}
          categoryTitle={category ? category.title[locale] : undefined}
          monthlyTarget={category?.monthlyAmount}
          saving={saving}
          onSaveDraft={saveDraft}
          onSubmit={submitForReview}
          onUploadPhotos={uploadPhotos}
          onUploadDocuments={uploadDocuments}
          onOpenDocument={openDocument}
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

function Prompt({ locale, kind, onRegister }: { locale: Locale; kind: 'signin' | 'register'; onRegister?: () => void }) {
  const tr = locale === 'uk'
  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <p className="text-base font-semibold" style={{ color: 'oklch(0.35 0.055 261)' }}>
        {kind === 'signin'
          ? (tr ? 'Увійдіть, щоб відкрити кабінет родини.' : 'Sign in to open your family dashboard.')
          : (tr ? 'У вас ще немає профілю родини.' : 'You don’t have a family profile yet.')}
      </p>
      {kind === 'register' && (
        <button onClick={onRegister} className="mt-5 px-6 py-3 rounded-full text-sm font-black text-white" style={{ backgroundColor: BLUE }}>
          {tr ? 'Зареєструвати родину' : 'Register your family'}
        </button>
      )}
    </div>
  )
}
