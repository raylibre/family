import { useState } from 'react'
import type { Locale } from '../../../shell/components/AppShell'
import {
  NEED_OPTIONS, MEMBER_STATUS_OPTIONS, PAYMENT_METHOD_TYPES, paymentMeta,
  LIMITS, PHOTO_ACCEPT, DOC_ACCEPT, ageFromBirthday,
} from '../../../lib/familyOptions'

const BLUE  = 'oklch(0.42 0.175 260)'
const GOLD  = 'oklch(0.83 0.18 88)'
const NAVY  = 'oklch(0.18 0.055 261)'
const CORAL = 'oklch(0.68 0.20 24)'
const MUTED = 'oklch(0.55 0.07 258)'
const GREEN = 'oklch(0.45 0.14 155)'
const BORDER = 'oklch(0.91 0.025 258)'

export interface PaymentMethodForm { id: string; type: string; value: string; label: string }
export interface ChildForm { id: string; name: string; birthday: string }
export interface MemberForm { id: string; name: string; relation: string; birthday: string }

export interface FamilyFormData {
  familyName: string
  storyUk: string
  storyEn: string
  memberStatus: string
  memberName: string
  memberRank: string
  memberBio: string
  memberBirthday: string
  memberEventDate: string
  children: ChildForm[]
  familyMembers: MemberForm[]
  selectedNeeds: string[]
  customNeed: string
  galleryPhotos: string[]
  documents: { name: string; path: string }[]
  paymentMethods: PaymentMethodForm[]
  whatsapp: string
  signal: string
  viber: string
}

interface Props {
  locale: Locale
  initial: FamilyFormData
  status: string
  rejectionNote?: string
  categoryTitle?: string
  monthlyTarget?: number
  saving: boolean
  onSaveDraft: (d: FamilyFormData) => Promise<void>
  onSubmit: (d: FamilyFormData) => Promise<{ ok: boolean; error?: string }>
  onUploadPhotos: (files: File[]) => Promise<string[]>
  onUploadDocuments: (files: File[]) => Promise<{ name: string; path: string }[]>
  onOpenDocument: (path: string) => Promise<string | null>
}

const uid = () => Math.random().toString(36).slice(2, 9)

export function FamilyProfileEditor(props: Props) {
  const { locale } = props
  const [d, setD] = useState<FamilyFormData>(props.initial)
  const [busyPhotos, setBusyPhotos] = useState(false)
  const [busyDocs, setBusyDocs] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  const tr = locale === 'uk'

  function set<K extends keyof FamilyFormData>(key: K, value: FamilyFormData[K]) {
    setD(prev => ({ ...prev, [key]: value }))
    setSavedMsg(null)
  }

  // ── Photos ──────────────────────────────────────────────────────────────
  async function addPhotos(files: FileList | null) {
    if (!files || !files.length) return
    const picked = Array.from(files)
    const tooBig = picked.find(f => f.size > LIMITS.photoMaxBytes)
    if (tooBig) {
      setErrors([tr ? `Фото «${tooBig.name}» більше 5 МБ.` : `Photo “${tooBig.name}” exceeds 5 MB.`])
      return
    }
    const room = LIMITS.photosMax - d.galleryPhotos.length
    if (room <= 0) return
    setBusyPhotos(true)
    try {
      const urls = await props.onUploadPhotos(picked.slice(0, room))
      set('galleryPhotos', [...d.galleryPhotos, ...urls])
    } catch (e) {
      setErrors([(e as Error).message])
    } finally {
      setBusyPhotos(false)
    }
  }
  function removePhoto(url: string) {
    set('galleryPhotos', d.galleryPhotos.filter(p => p !== url))
  }
  function makeHero(url: string) {
    set('galleryPhotos', [url, ...d.galleryPhotos.filter(p => p !== url)])
  }

  // ── Documents ───────────────────────────────────────────────────────────
  async function addDocuments(files: FileList | null) {
    if (!files || !files.length) return
    const picked = Array.from(files)
    const tooBig = picked.find(f => f.size > LIMITS.docMaxBytes)
    if (tooBig) {
      setErrors([tr ? `Документ «${tooBig.name}» більше 10 МБ.` : `Document “${tooBig.name}” exceeds 10 MB.`])
      return
    }
    const room = LIMITS.docsMax - d.documents.length
    if (room <= 0) return
    setBusyDocs(true)
    try {
      const added = await props.onUploadDocuments(picked.slice(0, room))
      set('documents', [...d.documents, ...added])
    } catch (e) {
      setErrors([(e as Error).message])
    } finally {
      setBusyDocs(false)
    }
  }
  function removeDocument(path: string) {
    set('documents', d.documents.filter(doc => doc.path !== path))
  }
  async function openDoc(path: string) {
    const url = await props.onOpenDocument(path)
    if (url) window.open(url, '_blank')
  }

  // ── Children & members ──────────────────────────────────────────────────
  function addChild() { set('children', [...d.children, { id: uid(), name: '', birthday: '' }]) }
  function updateChild(id: string, patch: Partial<ChildForm>) {
    set('children', d.children.map(c => c.id === id ? { ...c, ...patch } : c))
  }
  function removeChild(id: string) { set('children', d.children.filter(c => c.id !== id)) }

  function addMember() { set('familyMembers', [...d.familyMembers, { id: uid(), name: '', relation: '', birthday: '' }]) }
  function updateMember(id: string, patch: Partial<MemberForm>) {
    set('familyMembers', d.familyMembers.map(m => m.id === id ? { ...m, ...patch } : m))
  }
  function removeMember(id: string) { set('familyMembers', d.familyMembers.filter(m => m.id !== id)) }

  // ── Needs ───────────────────────────────────────────────────────────────
  function toggleNeed(id: string) {
    set('selectedNeeds', d.selectedNeeds.includes(id)
      ? d.selectedNeeds.filter(n => n !== id)
      : [...d.selectedNeeds, id])
  }

  // ── Payment methods ─────────────────────────────────────────────────────
  function addPayment() {
    set('paymentMethods', [...d.paymentMethods, { id: uid(), type: PAYMENT_METHOD_TYPES[0].type, value: '', label: '' }])
  }
  function updatePayment(id: string, patch: Partial<PaymentMethodForm>) {
    set('paymentMethods', d.paymentMethods.map(p => p.id === id ? { ...p, ...patch } : p))
  }
  function removePayment(id: string) { set('paymentMethods', d.paymentMethods.filter(p => p.id !== id)) }

  // ── Validation ──────────────────────────────────────────────────────────
  function validate(): string[] {
    const e: string[] = []
    if (!d.familyName.trim()) e.push(tr ? 'Вкажіть назву родини.' : 'Family name is required.')
    if (d.storyUk.trim().length < LIMITS.storyMin)
      e.push(tr ? `Історія має містити щонайменше ${LIMITS.storyMin} символів.` : `Story must be at least ${LIMITS.storyMin} characters.`)
    if (!d.memberStatus) e.push(tr ? 'Оберіть статус захисника.' : 'Select the defender status.')
    if (!d.memberName.trim()) e.push(tr ? "Вкажіть ім'я захисника." : "Defender's name is required.")
    if (d.selectedNeeds.length === 0 && !d.customNeed.trim())
      e.push(tr ? 'Оберіть хоча б одну потребу.' : 'Select at least one need.')
    if (d.galleryPhotos.length < LIMITS.photosMin)
      e.push(tr ? `Додайте щонайменше ${LIMITS.photosMin} фото.` : `Add at least ${LIMITS.photosMin} photos.`)
    if (d.paymentMethods.filter(p => p.value.trim()).length === 0)
      e.push(tr ? 'Додайте хоча б один спосіб підтримки.' : 'Add at least one payment method.')
    return e
  }

  async function handleSaveDraft() {
    setErrors([])
    await props.onSaveDraft(d)
    setSavedMsg(tr ? 'Чернетку збережено.' : 'Draft saved.')
  }

  async function handleSubmit() {
    const e = validate()
    setErrors(e)
    if (e.length) { window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    const res = await props.onSubmit(d)
    if (!res.ok) setErrors([res.error ?? (tr ? 'Помилка.' : 'Error.')])
    else setSavedMsg(tr ? 'Подано на перевірку!' : 'Submitted for review!')
  }

  const t = tr ? UK : EN

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 flex flex-col gap-6" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <div>
        <h1 className="text-2xl sm:text-3xl font-black" style={{ color: NAVY }}>{t.title}</h1>
        <p className="text-sm mt-1" style={{ color: MUTED }}>{t.subtitle}</p>
      </div>

      <StatusBanner locale={locale} status={props.status} rejectionNote={props.rejectionNote} />

      {errors.length > 0 && (
        <div className="rounded-2xl p-4" style={{ backgroundColor: 'oklch(0.96 0.03 28)' }}>
          <ul className="list-disc pl-5 flex flex-col gap-1">
            {errors.map((er, i) => <li key={i} className="text-sm" style={{ color: 'oklch(0.45 0.18 24)' }}>{er}</li>)}
          </ul>
        </div>
      )}
      {savedMsg && (
        <div className="rounded-2xl p-3 text-sm font-semibold" style={{ backgroundColor: 'oklch(0.95 0.06 155)', color: GREEN }}>
          {savedMsg}
        </div>
      )}

      {/* Family name */}
      <Section title={t.basics}>
        <Labeled label={t.familyName}>
          <Text value={d.familyName} onChange={v => set('familyName', v)} maxLength={120} placeholder={t.familyNamePh} />
        </Labeled>
      </Section>

      {/* Story */}
      <Section title={t.story}>
        <Labeled label={t.storyUk} hint={`${d.storyUk.length}/${LIMITS.storyMax}`}>
          <Area value={d.storyUk} onChange={v => set('storyUk', v.slice(0, LIMITS.storyMax))} rows={6} placeholder={t.storyPh} />
        </Labeled>
        <Labeled label={t.storyEn} hint={t.optional}>
          <Area value={d.storyEn} onChange={v => set('storyEn', v.slice(0, LIMITS.storyMax))} rows={5} placeholder={t.storyEnPh} />
        </Labeled>
      </Section>

      {/* Defender info */}
      <Section title={t.defender}>
        <Labeled label={t.status}>
          <div className="flex flex-wrap gap-2">
            {MEMBER_STATUS_OPTIONS.map(o => {
              const active = d.memberStatus === o.id
              return (
                <button key={o.id} type="button" onClick={() => set('memberStatus', o.id)}
                  className="px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all"
                  style={{ backgroundColor: active ? BLUE : 'oklch(0.95 0.02 258)', color: active ? 'white' : MUTED }}>
                  {tr ? o.uk : o.en}
                </button>
              )
            })}
          </div>
        </Labeled>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Labeled label={t.defenderName}>
            <Text value={d.memberName} onChange={v => set('memberName', v)} maxLength={LIMITS.memberName} />
          </Labeled>
          <Labeled label={t.rank} hint={t.optional}>
            <Text value={d.memberRank} onChange={v => set('memberRank', v)} maxLength={LIMITS.memberRank} />
          </Labeled>
          <Labeled label={t.birthday} hint={t.optional}>
            <DateInput value={d.memberBirthday} onChange={v => set('memberBirthday', v)} />
          </Labeled>
          <Labeled label={t.eventDate} hint={t.optional}>
            <DateInput value={d.memberEventDate} onChange={v => set('memberEventDate', v)} />
          </Labeled>
        </div>
        <Labeled label={t.bio} hint={`${d.memberBio.length}/${LIMITS.memberBio}`}>
          <Area value={d.memberBio} onChange={v => set('memberBio', v.slice(0, LIMITS.memberBio))} rows={4} />
        </Labeled>
      </Section>

      {/* Children */}
      <Section title={t.children} action={<AddBtn label={t.addChild} onClick={addChild} />}>
        {d.children.length === 0 && <Empty text={t.noChildren} />}
        <div className="flex flex-col gap-3">
          {d.children.map(c => {
            const age = ageFromBirthday(c.birthday)
            return (
              <div key={c.id} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-end p-3 rounded-xl" style={{ border: `1.5px solid ${BORDER}` }}>
                <Labeled label={t.childName}>
                  <Text value={c.name} onChange={v => updateChild(c.id, { name: v })} maxLength={LIMITS.childName} />
                </Labeled>
                <Labeled label={`${t.birthday}${age != null ? ` · ${age}` : ''}`}>
                  <DateInput value={c.birthday} onChange={v => updateChild(c.id, { birthday: v })} />
                </Labeled>
                <RemoveBtn onClick={() => removeChild(c.id)} />
              </div>
            )
          })}
        </div>
      </Section>

      {/* Other family members */}
      <Section title={t.members} action={<AddBtn label={t.addMember} onClick={addMember} />}>
        {d.familyMembers.length === 0 && <Empty text={t.noMembers} />}
        <div className="flex flex-col gap-3">
          {d.familyMembers.map(m => (
            <div key={m.id} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto_auto] gap-2 items-end p-3 rounded-xl" style={{ border: `1.5px solid ${BORDER}` }}>
              <Labeled label={t.name}><Text value={m.name} onChange={v => updateMember(m.id, { name: v })} maxLength={80} /></Labeled>
              <Labeled label={t.relation}><Text value={m.relation} onChange={v => updateMember(m.id, { relation: v })} maxLength={40} placeholder={t.relationPh} /></Labeled>
              <Labeled label={t.birthday}><DateInput value={m.birthday} onChange={v => updateMember(m.id, { birthday: v })} /></Labeled>
              <RemoveBtn onClick={() => removeMember(m.id)} />
            </div>
          ))}
        </div>
      </Section>

      {/* Needs */}
      <Section title={t.needs}>
        <div className="flex flex-wrap gap-2">
          {NEED_OPTIONS.map(n => {
            const active = d.selectedNeeds.includes(n.id)
            return (
              <button key={n.id} type="button" onClick={() => toggleNeed(n.id)}
                className="px-3.5 py-1.5 rounded-full text-sm font-semibold transition-all"
                style={{ backgroundColor: active ? GOLD : 'oklch(0.95 0.02 258)', color: active ? NAVY : MUTED }}>
                {tr ? n.uk : n.en}
              </button>
            )
          })}
        </div>
        <Labeled label={t.customNeed} hint={t.optional}>
          <Text value={d.customNeed} onChange={v => set('customNeed', v)} maxLength={80} />
        </Labeled>
      </Section>

      {/* Photos */}
      <Section title={`${t.photos} (${d.galleryPhotos.length}/${LIMITS.photosMax})`}>
        <p className="text-xs" style={{ color: MUTED }}>{t.photosHint}</p>
        <div className="flex flex-wrap gap-3 mt-1">
          {d.galleryPhotos.map((url, i) => (
            <div key={url} className="relative w-24 h-28 rounded-xl overflow-hidden group" style={{ border: i === 0 ? `2px solid ${GOLD}` : `1.5px solid ${BORDER}` }}>
              <img src={url} alt="" className="w-full h-full object-cover" />
              {i === 0 && <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-black" style={{ backgroundColor: GOLD, color: NAVY }}>{t.hero}</span>}
              <div className="absolute inset-x-0 bottom-0 flex">
                {i !== 0 && (
                  <button onClick={() => makeHero(url)} className="flex-1 text-[10px] font-bold py-1 text-white" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>{t.setHero}</button>
                )}
                <button onClick={() => removePhoto(url)} className="flex-1 text-[10px] font-bold py-1 text-white" style={{ backgroundColor: 'rgba(180,30,30,0.7)' }}>✕</button>
              </div>
            </div>
          ))}
          {d.galleryPhotos.length < LIMITS.photosMax && (
            <label className="w-24 h-28 rounded-xl flex items-center justify-center cursor-pointer text-sm font-bold" style={{ border: `1.5px dashed ${BORDER}`, color: BLUE }}>
              {busyPhotos ? '…' : '+'}
              <input type="file" accept={PHOTO_ACCEPT} multiple className="hidden" onChange={e => { addPhotos(e.target.files); e.currentTarget.value = '' }} />
            </label>
          )}
        </div>
      </Section>

      {/* Documents */}
      <Section title={`${t.documents} (${d.documents.length}/${LIMITS.docsMax})`}>
        <p className="text-xs" style={{ color: MUTED }}>{t.documentsHint}</p>
        <div className="flex flex-col gap-2 mt-1">
          {d.documents.map(doc => (
            <div key={doc.path} className="flex items-center gap-2 p-2.5 rounded-xl" style={{ border: `1.5px solid ${BORDER}` }}>
              <span className="text-sm flex-1 truncate" style={{ color: NAVY }}>{doc.name}</span>
              <button onClick={() => openDoc(doc.path)} className="text-xs font-bold" style={{ color: BLUE }}>{t.view}</button>
              <button onClick={() => removeDocument(doc.path)} className="text-xs font-bold" style={{ color: CORAL }}>✕</button>
            </div>
          ))}
          {d.documents.length < LIMITS.docsMax && (
            <label className="p-3 rounded-xl text-sm font-bold text-center cursor-pointer" style={{ border: `1.5px dashed ${BORDER}`, color: BLUE }}>
              {busyDocs ? (tr ? 'Завантаження…' : 'Uploading…') : `+ ${t.addDocument}`}
              <input type="file" accept={DOC_ACCEPT} multiple className="hidden" onChange={e => { addDocuments(e.target.files); e.currentTarget.value = '' }} />
            </label>
          )}
        </div>
      </Section>

      {/* Payment methods */}
      <Section title={t.payments} action={<AddBtn label={t.addPayment} onClick={addPayment} />}>
        {d.paymentMethods.length === 0 && <Empty text={t.noPayments} />}
        <div className="flex flex-col gap-3">
          {d.paymentMethods.map(p => {
            const meta = paymentMeta(p.type)
            return (
              <div key={p.id} className="grid grid-cols-1 sm:grid-cols-[160px_1fr_auto] gap-2 items-end p-3 rounded-xl" style={{ border: `1.5px solid ${BORDER}` }}>
                <Labeled label={t.method}>
                  <select value={p.type} onChange={e => updatePayment(p.id, { type: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl text-sm border-2 outline-none bg-white" style={{ borderColor: BORDER, color: NAVY }}>
                    {PAYMENT_METHOD_TYPES.map(m => <option key={m.type} value={m.type}>{tr ? m.label.uk : m.label.en}</option>)}
                  </select>
                </Labeled>
                <Labeled label={t.value}>
                  <Text value={p.value} onChange={v => updatePayment(p.id, { value: v })} placeholder={meta?.placeholder} />
                </Labeled>
                <RemoveBtn onClick={() => removePayment(p.id)} />
              </div>
            )
          })}
        </div>
      </Section>

      {/* Contacts */}
      <Section title={t.contacts}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Labeled label="WhatsApp" hint={t.optional}><Text value={d.whatsapp} onChange={v => set('whatsapp', v)} placeholder="+380..." /></Labeled>
          <Labeled label="Viber" hint={t.optional}><Text value={d.viber} onChange={v => set('viber', v)} placeholder="+380..." /></Labeled>
          <Labeled label="Signal" hint={t.optional}><Text value={d.signal} onChange={v => set('signal', v)} placeholder="+380..." /></Labeled>
        </div>
      </Section>

      {/* Actions */}
      <div className="sticky bottom-0 -mx-4 px-4 py-3 flex gap-3 bg-white" style={{ borderTop: `1.5px solid ${BORDER}` }}>
        <button onClick={handleSaveDraft} disabled={props.saving}
          className="flex-1 py-3 rounded-full text-sm font-black border-2 transition-colors"
          style={{ borderColor: BLUE, color: BLUE, backgroundColor: 'white' }}>
          {props.saving ? '…' : t.saveDraft}
        </button>
        <button onClick={handleSubmit} disabled={props.saving}
          className="flex-1 py-3 rounded-full text-sm font-black text-white transition-colors"
          style={{ backgroundColor: CORAL }}>
          {t.submit}
        </button>
      </div>
    </div>
  )
}

// ── Status banner ───────────────────────────────────────────────────────────
function StatusBanner({ locale, status, rejectionNote }: { locale: Locale; status: string; rejectionNote?: string }) {
  const tr = locale === 'uk'
  const map: Record<string, { bg: string; color: string; text: string }> = {
    draft:    { bg: 'oklch(0.96 0.02 258)', color: MUTED,  text: tr ? 'Чернетка — заповніть профіль та подайте на перевірку.' : 'Draft — fill in your profile and submit for review.' },
    pending:  { bg: 'oklch(0.96 0.04 75)',  color: 'oklch(0.50 0.12 65)', text: tr ? 'На перевірці адміністратором. Профіль ще не опубліковано.' : 'Under admin review. Your profile is not public yet.' },
    approved: { bg: 'oklch(0.95 0.06 155)', color: GREEN,  text: tr ? 'Опубліковано! Ваша картка показується донорам.' : 'Approved! Your card is visible to donors.' },
    rejected: { bg: 'oklch(0.96 0.03 28)',  color: 'oklch(0.45 0.18 24)', text: tr ? 'Відхилено. Внесіть зміни та подайте знову.' : 'Rejected. Make changes and resubmit.' },
  }
  const s = map[status] ?? map.draft
  return (
    <div className="rounded-2xl px-4 py-3" style={{ backgroundColor: s.bg }}>
      <p className="text-sm font-semibold" style={{ color: s.color }}>{s.text}</p>
      {status === 'rejected' && rejectionNote && (
        <p className="text-xs mt-1" style={{ color: s.color }}>{tr ? 'Коментар: ' : 'Note: '}{rejectionNote}</p>
      )}
    </div>
  )
}

// ── Small UI helpers ─────────────────────────────────────────────────────────
function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 p-5 rounded-2xl" style={{ border: `1.5px solid ${BORDER}` }}>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-black" style={{ color: NAVY }}>{title}</h2>
        {action}
      </div>
      {children}
    </div>
  )
}
function Labeled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold" style={{ color: NAVY }}>{label}</label>
        {hint && <span className="text-[11px]" style={{ color: MUTED }}>{hint}</span>}
      </div>
      {children}
    </div>
  )
}
function Text({ value, onChange, placeholder, maxLength }: { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  return (
    <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength}
      className="w-full px-3 py-2.5 rounded-xl text-sm border-2 outline-none transition-colors"
      style={{ borderColor: BORDER, color: NAVY }}
      onFocus={e => { e.currentTarget.style.borderColor = BLUE }}
      onBlur={e => { e.currentTarget.style.borderColor = BORDER }} />
  )
}
function Area({ value, onChange, rows, placeholder }: { value: string; onChange: (v: string) => void; rows: number; placeholder?: string }) {
  return (
    <textarea value={value} onChange={e => onChange(e.target.value)} rows={rows} placeholder={placeholder}
      className="w-full px-3 py-2.5 rounded-xl text-sm border-2 outline-none resize-none transition-colors"
      style={{ borderColor: BORDER, color: NAVY }}
      onFocus={e => { e.currentTarget.style.borderColor = BLUE }}
      onBlur={e => { e.currentTarget.style.borderColor = BORDER }} />
  )
}
function DateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input type="date" value={value} onChange={e => onChange(e.target.value)}
      className="w-full px-3 py-2.5 rounded-xl text-sm border-2 outline-none" style={{ borderColor: BORDER, color: NAVY }} />
  )
}
function AddBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="text-xs font-bold px-3 py-1.5 rounded-full" style={{ backgroundColor: 'oklch(0.95 0.02 258)', color: BLUE }}>+ {label}</button>
}
function RemoveBtn({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} className="text-xs font-bold px-3 py-2.5 rounded-xl" style={{ color: CORAL }}>✕</button>
}
function Empty({ text }: { text: string }) {
  return <p className="text-sm" style={{ color: MUTED }}>{text}</p>
}

const UK = {
  title: 'Кабінет родини', subtitle: 'Заповніть профіль — на його основі формується ваша картка та сторінка.',
  basics: 'Основне', familyName: 'Назва родини', familyNamePh: 'Напр. Родина Петренків', story: 'Історія',
  storyUk: 'Історія (українською)', storyEn: 'Історія (English)', storyPh: 'Розкажіть про вашу родину та ситуацію…',
  storyEnPh: 'Optional English version for international donors…', optional: 'необовʼязково',
  defender: 'Інформація про захисника', status: 'Статус', defenderName: 'Імʼя захисника', rank: 'Звання / посада',
  birthday: 'Дата народження', eventDate: 'Дата події', bio: 'Короткий опис',
  children: 'Діти', addChild: 'Додати дитину', noChildren: 'Поки що не додано дітей.', childName: 'Імʼя',
  members: 'Члени родини', addMember: 'Додати', noMembers: 'Поки що не додано.', name: 'Імʼя', relation: 'Хто', relationPh: 'мама, бабуся…',
  needs: 'Потреби', customNeed: 'Інша потреба',
  photos: 'Фотографії', photosHint: 'Від 4 до 5 фото. Перше — головне фото картки.', hero: 'Головне', setHero: 'Зробити головним',
  documents: 'Скани документів', documentsHint: 'Приватні — бачите лише ви та адміністратор.', view: 'Переглянути', addDocument: 'Додати документ',
  payments: 'Способи підтримки', addPayment: 'Додати', noPayments: 'Додайте спосіб прямого переказу.', method: 'Спосіб', value: 'Реквізити',
  contacts: 'Контакти для звʼязку',
  saveDraft: 'Зберегти чернетку', submit: 'Подати на перевірку',
}
const EN: typeof UK = {
  title: 'Family dashboard', subtitle: 'Fill in your profile — your card and page are generated from it.',
  basics: 'Basics', familyName: 'Family name', familyNamePh: 'e.g. The Petrenko family', story: 'Story',
  storyUk: 'Story (Ukrainian)', storyEn: 'Story (English)', storyPh: 'Tell donors about your family and situation…',
  storyEnPh: 'Optional English version for international donors…', optional: 'optional',
  defender: 'Defender information', status: 'Status', defenderName: 'Defender name', rank: 'Rank / position',
  birthday: 'Date of birth', eventDate: 'Event date', bio: 'Short bio',
  children: 'Children', addChild: 'Add child', noChildren: 'No children added yet.', childName: 'Name',
  members: 'Family members', addMember: 'Add', noMembers: 'None added yet.', name: 'Name', relation: 'Relation', relationPh: 'mother, grandma…',
  needs: 'Needs', customNeed: 'Other need',
  photos: 'Photos', photosHint: '4 to 5 photos. The first is the card hero.', hero: 'Hero', setHero: 'Set hero',
  documents: 'Document scans', documentsHint: 'Private — only you and the admin can see them.', view: 'View', addDocument: 'Add document',
  payments: 'Payment methods', addPayment: 'Add', noPayments: 'Add a direct-transfer method.', method: 'Method', value: 'Details',
  contacts: 'Contact methods',
  saveDraft: 'Save draft', submit: 'Submit for review',
}
