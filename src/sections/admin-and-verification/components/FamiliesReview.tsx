import { useState } from 'react'
import { MEMBER_STATUS_OPTIONS, paymentMeta } from '../../../lib/familyOptions'

const BLUE   = 'oklch(0.42 0.175 260)'
const CORAL  = 'oklch(0.68 0.20 24)'
const NAVY   = 'oklch(0.18 0.055 261)'
const BORDER = 'oklch(0.91 0.025 258)'
const MUTED  = 'oklch(0.55 0.07 258)'
const GREEN  = 'oklch(0.42 0.14 155)'
const GOLD   = 'oklch(0.62 0.14 88)'

export interface FamilyReviewRecord {
  id: string
  familyName: string
  categoryId: string
  status: string
  submittedAt: string
  userEmail: string
  story: string
  memberName: string
  memberStatus: string
  photos: string[]
  documents: { name: string; path: string }[]
  paymentMethods: { type: string; value: string }[]
  rejectionNote: string | null
}

interface Props {
  families: FamilyReviewRecord[]
  onApprove: (id: string) => void
  onReject: (id: string, note?: string) => void
  onOpenDocument: (path: string) => Promise<string | null>
}

type Filter = 'pending' | 'approved' | 'rejected' | 'all'

function memberStatusLabel(id: string): string {
  return MEMBER_STATUS_OPTIONS.find(o => o.id === id)?.uk ?? id
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; color: string; label: string }> = {
    draft:    { bg: 'oklch(0.95 0.02 258)', color: MUTED,  label: 'Чернетка' },
    pending:  { bg: 'oklch(0.97 0.025 85)', color: GOLD,   label: 'На перевірці' },
    approved: { bg: 'oklch(0.93 0.08 155)', color: GREEN,  label: 'Опубліковано' },
    rejected: { bg: 'oklch(0.97 0.018 28)', color: CORAL,  label: 'Відхилено' },
  }
  const s = map[status] ?? map.draft
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide"
      style={{ backgroundColor: s.bg, color: s.color }}>
      {s.label}
    </span>
  )
}

export function FamiliesReview({ families, onApprove, onReject, onOpenDocument }: Props) {
  const [filter, setFilter] = useState<Filter>('pending')
  const [processing, setProcessing] = useState<string | null>(null)

  const counts = {
    pending:  families.filter(f => f.status === 'pending').length,
    approved: families.filter(f => f.status === 'approved').length,
    rejected: families.filter(f => f.status === 'rejected').length,
    all:      families.length,
  }
  const filtered = filter === 'all' ? families : families.filter(f => f.status === filter)

  async function openDoc(path: string) {
    const url = await onOpenDocument(path)
    if (url) window.open(url, '_blank')
  }

  function handleReject(id: string) {
    const note = window.prompt('Причина відхилення (необовʼязково):') ?? undefined
    setProcessing(id)
    onReject(id, note)
    setTimeout(() => setProcessing(null), 400)
  }
  function handleApprove(id: string) {
    setProcessing(id)
    onApprove(id)
    setTimeout(() => setProcessing(null), 400)
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {(['pending', 'approved', 'rejected', 'all'] as Filter[]).map(f => {
          const active = filter === f
          const label = { pending: 'На перевірці', approved: 'Опубліковані', rejected: 'Відхилені', all: 'Усі' }[f]
          return (
            <button key={f} onClick={() => setFilter(f)}
              className="px-3.5 py-1.5 rounded-full text-sm font-bold transition-all"
              style={{ backgroundColor: active ? NAVY : 'oklch(0.95 0.02 258)', color: active ? 'white' : MUTED }}>
              {label} ({counts[f]})
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm py-16 text-center" style={{ color: MUTED }}>Немає родин у цій категорії.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map(f => (
            <div key={f.id} className="rounded-2xl p-4 sm:p-5" style={{ border: `1.5px solid ${BORDER}` }}>
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black" style={{ color: NAVY }}>{f.familyName || 'Без назви'}</h3>
                    <StatusBadge status={f.status} />
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: MUTED }}>
                    {f.userEmail} · {memberStatusLabel(f.memberStatus)} · {f.memberName}
                  </p>
                </div>
                <div className="flex gap-2">
                  {f.status !== 'approved' && (
                    <button onClick={() => handleApprove(f.id)} disabled={processing === f.id}
                      className="px-4 py-2 rounded-full text-xs font-bold text-white" style={{ backgroundColor: GREEN }}>
                      Опублікувати
                    </button>
                  )}
                  {f.status !== 'rejected' && (
                    <button onClick={() => handleReject(f.id)} disabled={processing === f.id}
                      className="px-4 py-2 rounded-full text-xs font-bold" style={{ backgroundColor: 'oklch(0.97 0.018 28)', color: CORAL }}>
                      Відхилити
                    </button>
                  )}
                </div>
              </div>

              {/* Photos */}
              {f.photos.length > 0 && (
                <div className="flex gap-2 mt-3 overflow-x-auto">
                  {f.photos.map((url, i) => (
                    <img key={i} src={url} alt="" className="w-16 h-20 rounded-lg object-cover flex-shrink-0" />
                  ))}
                </div>
              )}

              {/* Story */}
              {f.story && (
                <p className="text-sm mt-3 line-clamp-3" style={{ color: 'oklch(0.35 0.055 261)' }}>{f.story}</p>
              )}

              {/* Documents + payment methods */}
              <div className="flex flex-wrap gap-x-6 gap-y-2 mt-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: MUTED }}>Документи</p>
                  {f.documents.length === 0 ? (
                    <p className="text-xs" style={{ color: MUTED }}>—</p>
                  ) : (
                    <div className="flex flex-col gap-1 mt-1">
                      {f.documents.map(doc => (
                        <button key={doc.path} onClick={() => openDoc(doc.path)} className="text-xs font-bold text-left" style={{ color: BLUE }}>
                          📄 {doc.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: MUTED }}>Способи підтримки</p>
                  {f.paymentMethods.length === 0 ? (
                    <p className="text-xs" style={{ color: MUTED }}>—</p>
                  ) : (
                    <div className="flex flex-col gap-0.5 mt-1">
                      {f.paymentMethods.map((p, i) => (
                        <p key={i} className="text-xs" style={{ color: NAVY }}>
                          {paymentMeta(p.type)?.label.uk ?? p.type}: <span style={{ color: MUTED }}>{p.value}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {f.status === 'rejected' && f.rejectionNote && (
                <p className="text-xs mt-3" style={{ color: CORAL }}>Коментар: {f.rejectionNote}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
