import { useState, useEffect } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AppShell } from '../shell/components/AppShell'
import { AdminLogin } from '../sections/admin-and-verification/components/AdminLogin'
import { DonationsReview } from '../sections/admin-and-verification/components/DonationsReview'
import { FamiliesReview } from '../sections/admin-and-verification/components/FamiliesReview'
import type { FamilyReviewRecord } from '../sections/admin-and-verification/components/FamiliesReview'
import { useAuth } from '../hooks/useAuth'
import type { DonationRecord, AdminUser } from '@/../product/sections/admin-and-verification/types'

const BLUE = 'oklch(0.42 0.175 260)'
const NAVY = 'oklch(0.18 0.055 261)'
const MUTED = 'oklch(0.55 0.07 258)'

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('')
}

export function AdminRoute() {
  const navigate = useNavigate()
  const { user, loading: authLoading, signOut } = useAuth()
  const [tab, setTab] = useState<'donations' | 'families'>('families')
  const [donations, setDonations] = useState<DonationRecord[]>([])
  const [families, setFamilies] = useState<FamilyReviewRecord[]>([])
  const [dataLoading, setDataLoading] = useState(false)

  useEffect(() => {
    if (user?.role === 'admin') {
      loadDonations()
      loadFamilies()
    }
  }, [user?.role])

  async function loadFamilies() {
    const { data, error } = await supabase
      .from('family_profiles')
      .select('*')
      .order('updated_at', { ascending: false, nullsFirst: false })

    if (!error && data) {
      setFamilies(data.map(row => ({
        id: row.id,
        familyName: row.family_name ?? '',
        categoryId: row.category_id,
        status: row.registration_status ?? 'draft',
        submittedAt: row.updated_at ?? row.created_at ?? '',
        userEmail: row.email ?? '',
        story: row.story_uk ?? row.story ?? '',
        memberName: row.member_name ?? '',
        memberStatus: row.member_status ?? '',
        photos: row.gallery_photos ?? (row.photo_url ? [row.photo_url] : []),
        documents: row.documents ?? [],
        paymentMethods: row.payment_methods ?? [],
        rejectionNote: row.rejection_note ?? null,
      })))
    }
  }

  async function handleApproveFamily(familyId: string) {
    await supabase.from('family_profiles').update({ registration_status: 'approved', rejection_note: null }).eq('id', familyId)
    setFamilies(prev => prev.map(f => f.id === familyId ? { ...f, status: 'approved', rejectionNote: null } : f))
  }

  async function handleRejectFamily(familyId: string, note?: string) {
    await supabase.from('family_profiles').update({ registration_status: 'rejected', rejection_note: note ?? null }).eq('id', familyId)
    setFamilies(prev => prev.map(f => f.id === familyId ? { ...f, status: 'rejected', rejectionNote: note ?? null } : f))
  }

  async function openFamilyDocument(path: string): Promise<string | null> {
    const { data } = await supabase.storage.from('family-documents').createSignedUrl(path, 120)
    return data?.signedUrl ?? null
  }

  async function loadDonations() {
    setDataLoading(true)
    const { data, error } = await supabase
      .from('donations')
      .select('*, family_profiles(family_name)')
      .order('created_at', { ascending: false })

    if (!error && data) {
      setDonations(
        data.map(row => ({
          id: row.id,
          familyId: row.family_id,
          familyName: (row.family_profiles as { family_name?: string } | null)?.family_name ?? 'Unknown Family',
          donorName: row.donor_name ?? '',
          donorEmail: row.donor_email ?? '',
          amount: row.amount,
          currency: row.currency ?? 'USD',
          status: row.status === 'rejected' ? 'cancelled' : row.status as DonationRecord['status'],
          submittedAt: row.created_at,
          note: row.note ?? '',
          proofScreenshot: row.proof_screenshot ?? '',
        }))
      )
    }
    setDataLoading(false)
  }

  async function handleLogin(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  async function handleApproveDonation(donationId: string) {
    await supabase.from('donations').update({ status: 'approved' }).eq('id', donationId)
  }

  async function handleCancelDonation(donationId: string) {
    await supabase.from('donations').update({ status: 'rejected' }).eq('id', donationId)
  }

  if (authLoading) return <LoadingState />

  if (!user) {
    return <AdminLogin onLogin={handleLogin} />
  }

  if (user.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  const adminUser: AdminUser = {
    id: '',
    name: user.name ?? '',
    email: user.email ?? '',
    role: 'admin',
    avatarInitials: getInitials(user.name ?? ''),
  }

  return (
    <AppShell
      user={user}
      onNavigateHome={() => navigate('/')}
      onNavigateAdmin={() => navigate('/admin')}
      onLogout={signOut}
    >
      <div className="max-w-5xl mx-auto px-4 pt-6">
        <div className="flex gap-2">
          {(['families', 'donations'] as const).map(tb => {
            const active = tab === tb
            const label = tb === 'families' ? 'Родини' : 'Донати'
            return (
              <button key={tb} onClick={() => setTab(tb)}
                className="px-4 py-2 rounded-full text-sm font-bold transition-all"
                style={{ backgroundColor: active ? NAVY : 'oklch(0.95 0.02 258)', color: active ? 'white' : MUTED }}>
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {dataLoading ? (
        <LoadingState />
      ) : tab === 'families' ? (
        <FamiliesReview
          families={families}
          onApprove={handleApproveFamily}
          onReject={handleRejectFamily}
          onOpenDocument={openFamilyDocument}
        />
      ) : (
        <DonationsReview
          donations={donations}
          adminUser={adminUser}
          onApproveDonation={handleApproveDonation}
          onCancelDonation={handleCancelDonation}
        />
      )}
    </AppShell>
  )
}

function LoadingState() {
  return (
    <div
      className="fixed inset-0 flex flex-col items-center justify-center gap-4"
      style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}
    >
      <div
        className="w-10 h-10 rounded-full border-4 animate-spin"
        style={{ borderColor: `${BLUE}30`, borderTopColor: BLUE }}
      />
    </div>
  )
}
