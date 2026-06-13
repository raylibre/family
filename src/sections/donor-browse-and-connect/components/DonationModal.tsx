import { useState, useRef } from 'react'
import type { Family, PaymentMethod, Locale } from '@/../product/sections/donor-browse-and-connect/types'
import { paymentMeta } from '../../../lib/familyOptions'
import { buildMethodAction } from '../../../lib/paymentLinks'
import type { MethodAction, DonationContext } from '../../../lib/paymentLinks'
import { LoginModal } from '../../../shell/components/LoginModal'

const BLUE       = 'oklch(0.42 0.175 260)'
const CORAL      = 'oklch(0.68 0.20 24)'
const CORAL_DEEP = 'oklch(0.55 0.20 24)'
const NAVY       = 'oklch(0.18 0.055 261)'
const CREAM      = 'oklch(0.985 0.012 75)'
const BORDER     = 'oklch(0.91 0.025 258)'
const GREEN      = 'oklch(0.42 0.14 155)'
const MUTED      = 'oklch(0.55 0.07 258)'

interface DonationModalProps {
  family: Family
  amount: number
  locale?: Locale
  /** Email of the signed-in donor, if any. When set, the modal skips the
   *  anonymous-vs-track choice and records the donation against this email. */
  donorEmail?: string
  onClose: () => void
  onConfirm?: (familyId: string, amount: number, note?: string, method?: string) => void
}

type Step = 'identity' | 'methods' | 'confirm' | 'success'

const T = {
  uk: {
    donateTo: 'Підтримати',
    done: '✓ Готово',
    identityTitle: 'Як ви хочете передати допомогу?',
    track: 'Відстежувати мою допомогу',
    trackSub: 'Увійдіть або зареєструйтесь, щоб бачити історію та слідкувати за родиною.',
    anon: 'Передати анонімно',
    anonSub: 'Без реєстрації. Кошти все одно йдуть напряму родині.',
    donatingAs: 'Ви передаєте як',
    chooseMethod: 'Оберіть зручний спосіб переказу',
    directNote: 'Кошти йдуть напряму родині. Після переказу поверніться та підтвердіть нижче.',
    noMethods: 'Родина ще не додала способів підтримки. Зверніться до адміністратора платформи.',
    sentMoney: 'Я переказав(ла) кошти →',
    amountSent: 'Сума, яку ви переказали (USD)',
    noteLabel: 'Коментар',
    optional: '(необовʼязково)',
    notePh: 'Додайте коментар до переказу…',
    submit: 'Підтвердити переказ',
    back: '← Назад',
    close: 'Закрити',
    thanks: 'Дякуємо за вашу підтримку!',
    recorded: 'Ваш внесок записано та очікує підтвердження адміністратора. Банка оновиться після підтвердження — зазвичай протягом 24 годин.',
    myCabinet: 'Мій кабінет',
    open: 'Відкрити',
    copy: 'Копіювати',
    copied: '✓ Скопійовано',
    amountToSend: 'Сума до переказу',
    reference: 'Призначення',
    prefilled: 'Сума вже підставлена у застосунку.',
    enterIn: (a: string) => `Введіть ${a} у застосунку.`,
  },
  en: {
    donateTo: 'Donate to',
    done: '✓ Done',
    identityTitle: 'How would you like to give?',
    track: 'Track my help',
    trackSub: 'Sign in or register to see your history and follow the family.',
    anon: 'Give anonymously',
    anonSub: 'No account needed. Funds still go directly to the family.',
    donatingAs: 'Donating as',
    chooseMethod: 'Choose a transfer method',
    directNote: 'Funds go directly to the family. After transferring, come back and confirm below.',
    noMethods: 'This family hasn’t added support methods yet. Please reach out to the platform admin.',
    sentMoney: 'I’ve sent the money →',
    amountSent: 'Amount you sent (USD)',
    noteLabel: 'Note',
    optional: '(optional)',
    notePh: 'Add a note about your transfer…',
    submit: 'Submit confirmation',
    back: '← Back',
    close: 'Close',
    thanks: 'Thank you for your support!',
    recorded: 'Your donation is recorded and pending admin review. The jar will update once approved — usually within 24 hours.',
    myCabinet: 'My cabinet',
    open: 'Open',
    copy: 'Copy',
    copied: '✓ Copied',
    amountToSend: 'Amount to send',
    reference: 'Reference',
    prefilled: 'The amount is pre-filled in the app.',
    enterIn: (a: string) => `Enter ${a} in the app.`,
  },
}

export function DonationModal({
  family, amount, locale = 'uk', donorEmail, onClose, onConfirm,
}: DonationModalProps) {
  const t = T[locale]
  const methods: PaymentMethod[] = (family.paymentMethods ?? []).filter(m => m.value)
  const ctx: DonationContext = { amountUsd: amount, familyName: family.name, locale }

  const [step, setStep] = useState<Step>(donorEmail ? 'methods' : 'identity')
  const [confirmAmount, setConfirmAmount] = useState(String(amount))
  const [note, setNote] = useState('')
  const [usedMethod, setUsedMethod] = useState<string | undefined>(undefined)
  const [showLogin, setShowLogin] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // If the donor signs in while on the identity step (LoginModal closes itself
  // on success), advance past it without a setState-in-effect.
  const effectiveStep: Step = step === 'identity' && donorEmail ? 'methods' : step

  function handleConfirm() {
    onConfirm?.(family.id, Number(confirmAmount) || amount, note || undefined, usedMethod)
    setStep('success')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'rgba(15,30,61,0.60)', backdropFilter: 'blur(5px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="relative w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col"
        style={{ backgroundColor: 'white', maxHeight: '92vh', fontFamily: "'DM Sans', system-ui, sans-serif" }}
      >
        {/* ── Header ── */}
        <div className="flex items-start justify-between px-6 pt-6 pb-5" style={{ borderBottom: `1.5px solid ${BORDER}` }}>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-0.5" style={{ color: MUTED }}>
              {effectiveStep === 'success' ? t.done : t.donateTo}
            </p>
            <h2 className="text-lg font-black" style={{ color: NAVY }}>{family.name}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-colors flex-shrink-0 ml-3"
            style={{ backgroundColor: 'oklch(0.94 0.02 258)', color: 'oklch(0.48 0.07 258)' }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'oklch(0.88 0.03 258)' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'oklch(0.94 0.02 258)' }}
            aria-label="Close"
          >
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* ── Scrollable body ── */}
        <div className="overflow-y-auto flex-1 px-6 py-5 flex flex-col gap-5">

          {/* ── STEP: Identity (anonymous vs. track) ── */}
          {effectiveStep === 'identity' && (
            <>
              <AmountBadge amount={amount} />
              <p className="text-sm font-bold" style={{ color: NAVY }}>{t.identityTitle}</p>

              <button
                onClick={() => setShowLogin(true)}
                className="w-full text-left rounded-2xl px-5 py-4 transition-all"
                style={{ border: `2px solid ${BLUE}`, backgroundColor: 'oklch(0.97 0.018 258)' }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'oklch(0.95 0.025 258)' }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'oklch(0.97 0.018 258)' }}
              >
                <p className="text-sm font-black" style={{ color: BLUE }}>{t.track}</p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: MUTED }}>{t.trackSub}</p>
              </button>

              <button
                onClick={() => setStep('methods')}
                className="w-full text-left rounded-2xl px-5 py-4 transition-all"
                style={{ border: `1.5px solid ${BORDER}`, backgroundColor: 'white' }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = CREAM }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'white' }}
              >
                <p className="text-sm font-black" style={{ color: NAVY }}>{t.anon}</p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: MUTED }}>{t.anonSub}</p>
              </button>
            </>
          )}

          {/* ── STEP: Methods ── */}
          {effectiveStep === 'methods' && (
            <>
              <AmountBadge amount={amount} />

              {donorEmail && (
                <p className="text-xs" style={{ color: MUTED }}>
                  {t.donatingAs} <span className="font-bold" style={{ color: NAVY }}>{donorEmail}</span>
                </p>
              )}

              {methods.length > 0 ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-bold" style={{ color: NAVY }}>{t.chooseMethod}</p>
                  {methods.map((m, i) => (
                    <PaymentRow
                      key={i}
                      method={m}
                      ctx={ctx}
                      locale={locale}
                      onUse={() => setUsedMethod(m.type)}
                    />
                  ))}
                  <p className="text-xs" style={{ color: MUTED }}>{t.directNote}</p>
                </div>
              ) : (
                <div className="px-5 py-4 rounded-xl text-sm" style={{ backgroundColor: 'oklch(0.96 0.015 258)', color: MUTED }}>
                  {t.noMethods}
                </div>
              )}
            </>
          )}

          {/* ── STEP: Confirmation form ── */}
          {effectiveStep === 'confirm' && (
            <>
              <div>
                <label className="block text-sm font-bold mb-1.5" style={{ color: NAVY }}>{t.amountSent}</label>
                <div className="flex items-center rounded-xl px-4 py-3" style={{ border: `1.5px solid ${BORDER}` }}>
                  <span className="text-sm mr-2" style={{ color: MUTED }}>$</span>
                  <input
                    type="number"
                    value={confirmAmount}
                    onChange={e => setConfirmAmount(e.target.value)}
                    className="flex-1 outline-none bg-transparent text-sm font-bold"
                    style={{ color: NAVY, fontFamily: "'DM Sans', sans-serif" }}
                    min="1"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1.5" style={{ color: NAVY }}>
                  {locale === 'uk' ? 'Скриншот' : 'Screenshot'}{' '}
                  <span className="font-normal" style={{ color: MUTED }}>{t.optional}</span>
                </label>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="w-full rounded-xl px-4 py-3.5 text-sm font-medium text-left transition-colors"
                  style={{ border: `1.5px dashed oklch(0.87 0.03 258)`, color: MUTED, backgroundColor: CREAM }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = BLUE; e.currentTarget.style.color = BLUE }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'oklch(0.87 0.03 258)'; e.currentTarget.style.color = MUTED }}
                >
                  + {locale === 'uk' ? 'Завантажити скриншот переказу' : 'Upload transfer screenshot'}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" />
              </div>

              <div>
                <label className="block text-sm font-bold mb-1.5" style={{ color: NAVY }}>
                  {t.noteLabel}{' '}
                  <span className="font-normal" style={{ color: MUTED }}>{t.optional}</span>
                </label>
                <textarea
                  placeholder={t.notePh}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl px-4 py-3 text-sm resize-none outline-none"
                  style={{ border: `1.5px solid ${BORDER}`, color: NAVY, fontFamily: "'DM Sans', sans-serif", backgroundColor: 'white' }}
                />
              </div>
            </>
          )}

          {/* ── STEP: Success ── */}
          {effectiveStep === 'success' && (
            <div className="flex flex-col items-center text-center gap-5 py-4">
              <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ backgroundColor: 'oklch(0.93 0.10 155)' }}>
                <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                  <path d="M5 13l6 6 10-10" stroke={GREEN} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <p className="text-lg font-black" style={{ color: NAVY }}>{t.thanks}</p>
                <p className="text-sm mt-2 leading-relaxed" style={{ color: MUTED }}>{t.recorded}</p>
              </div>
              {donorEmail && (
                <a
                  href="/account"
                  className="px-6 py-2.5 rounded-full text-xs font-black text-center text-white transition-all"
                  style={{ backgroundColor: BLUE }}
                  onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.backgroundColor = 'oklch(0.30 0.14 260)' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.backgroundColor = BLUE }}
                >
                  {t.myCabinet}
                </a>
              )}
            </div>
          )}
        </div>

        {/* ── Footer actions ── */}
        <div className="px-6 pb-6 pt-4 flex flex-col gap-2.5" style={{ borderTop: `1.5px solid ${BORDER}` }}>
          {effectiveStep === 'methods' && (
            <button
              onClick={() => setStep('confirm')}
              disabled={methods.length === 0}
              className="w-full py-4 rounded-full font-black text-base text-white transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
              style={{ backgroundColor: CORAL, boxShadow: `0 6px 22px -4px ${CORAL}55` }}
              onMouseEnter={e => { if (methods.length) e.currentTarget.style.backgroundColor = CORAL_DEEP }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = CORAL }}
            >
              {t.sentMoney}
            </button>
          )}

          {effectiveStep === 'confirm' && (
            <>
              <button
                onClick={handleConfirm}
                className="w-full py-4 rounded-full font-black text-base text-white transition-all duration-200 hover:-translate-y-0.5"
                style={{ backgroundColor: CORAL, boxShadow: `0 6px 22px -4px ${CORAL}55` }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = CORAL_DEEP }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = CORAL }}
              >
                {t.submit}
              </button>
              <button
                onClick={() => setStep('methods')}
                className="text-sm font-semibold text-center transition-colors"
                style={{ color: MUTED }}
                onMouseEnter={e => { e.currentTarget.style.color = BLUE }}
                onMouseLeave={e => { e.currentTarget.style.color = MUTED }}
              >
                {t.back}
              </button>
            </>
          )}

          {effectiveStep === 'success' && (
            <button
              onClick={onClose}
              className="w-full py-4 rounded-full font-black text-base text-white transition-all"
              style={{ backgroundColor: BLUE }}
              onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'oklch(0.30 0.14 260)' }}
              onMouseLeave={e => { e.currentTarget.style.backgroundColor = BLUE }}
            >
              {t.close}
            </button>
          )}
        </div>
      </div>

      {showLogin && (
        <LoginModal locale={locale} initialAudience="donor" onClose={() => setShowLogin(false)} />
      )}
    </div>
  )
}

function AmountBadge({ amount }: { amount: number }) {
  return (
    <div className="self-start px-4 py-1.5 rounded-full text-base font-black" style={{ backgroundColor: 'oklch(0.95 0.025 258)', color: NAVY }}>
      ${amount}
    </div>
  )
}

function PaymentRow({ method, ctx, locale, onUse }: { method: PaymentMethod; ctx: DonationContext; locale: Locale; onUse: () => void }) {
  const t = T[locale]
  const meta = paymentMeta(method.type)
  const title = method.label?.trim() || (meta ? (locale === 'uk' ? meta.label.uk : meta.label.en) : method.type)
  const action: MethodAction = buildMethodAction(method, ctx)

  return (
    <div className="rounded-2xl px-4 py-3.5 flex flex-col gap-2.5" style={{ backgroundColor: CREAM, border: `1.5px solid ${BORDER}` }}>
      <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: MUTED }}>{title}</p>

      {action.kind === 'open' && (
        <>
          <a
            href={action.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onUse}
            className="w-full py-2.5 rounded-xl text-sm font-black text-center text-white transition-all"
            style={{ backgroundColor: BLUE }}
            onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.backgroundColor = 'oklch(0.30 0.14 260)' }}
            onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.backgroundColor = BLUE }}
          >
            {t.open} {title} →
          </a>
          <p className="text-[11px]" style={{ color: MUTED }}>
            {action.prefilled
              ? t.prefilled
              : t.enterIn(action.amountUah != null ? `₴${action.amountUah}` : `$${ctx.amountUsd}`)}
          </p>
        </>
      )}

      {action.kind === 'copy-card' && (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="text-base font-black break-all" style={{ color: NAVY, letterSpacing: '0.04em' }}>{action.cardNumber}</span>
            <CopyButton value={action.cardNumber} onCopy={onUse} locale={locale} />
          </div>
          <AmountAndReference amount={`₴${action.amountUah}`} reference={action.reference} locale={locale} onCopyRef={onUse} />
        </>
      )}

      {action.kind === 'copy-details' && (
        <>
          <div className="flex flex-col gap-1.5">
            {action.lines.map((line, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold break-all" style={{ color: NAVY }}>{line}</span>
                <CopyButton value={line} onCopy={onUse} locale={locale} />
              </div>
            ))}
          </div>
          <AmountAndReference amount={`$${action.amountUsd}`} reference={action.reference} locale={locale} onCopyRef={onUse} />
        </>
      )}
    </div>
  )
}

function AmountAndReference({ amount, reference, locale, onCopyRef }: { amount: string; reference: string; locale: Locale; onCopyRef: () => void }) {
  const t = T[locale]
  return (
    <div className="flex flex-col gap-1 pt-1" style={{ borderTop: `1px solid ${BORDER}` }}>
      <p className="text-[11px]" style={{ color: MUTED }}>
        {t.amountToSend}: <span className="font-bold" style={{ color: NAVY }}>{amount}</span>
      </p>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px]" style={{ color: MUTED }}>
          {t.reference}: <span className="font-semibold" style={{ color: NAVY }}>{reference}</span>
        </p>
        <CopyButton value={reference} onCopy={onCopyRef} locale={locale} />
      </div>
    </div>
  )
}

function CopyButton({ value, onCopy, locale }: { value: string; onCopy: () => void; locale: Locale }) {
  const t = T[locale]
  const [copied, setCopied] = useState(false)
  function copy() {
    navigator.clipboard.writeText(value).catch(() => {})
    onCopy()
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      onClick={copy}
      className="px-3 py-1.5 rounded-xl text-xs font-bold flex-shrink-0 transition-colors"
      style={{
        backgroundColor: copied ? 'oklch(0.93 0.10 155)' : 'oklch(0.95 0.025 258)',
        color: copied ? GREEN : BLUE,
      }}
    >
      {copied ? t.copied : t.copy}
    </button>
  )
}
