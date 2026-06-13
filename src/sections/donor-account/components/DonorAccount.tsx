import type { Locale } from '../../../shell/components/AppShell'
import data from '@/../product/sections/donor-browse-and-connect/data.json'

const BLUE  = 'oklch(0.42 0.175 260)'
const GOLD  = 'oklch(0.83 0.18 88)'
const NAVY  = 'oklch(0.18 0.055 261)'
const MUTED = 'oklch(0.55 0.07 258)'
const GREEN = 'oklch(0.45 0.14 155)'

export interface DonationItem {
  id: string
  familyId: string
  familyName: string
  familyPhoto?: string
  categoryId?: string
  amount: number
  currency: string
  status: string
  createdAt: string
}

interface Props {
  locale: Locale
  donorName: string
  items: DonationItem[]
  onOpenFamily: (familyId: string) => void
}

const STATUS_LABEL: Record<string, { uk: string; en: string; color: string; bg: string }> = {
  approved:  { uk: 'Підтверджено', en: 'Approved',  color: GREEN,                 bg: 'oklch(0.95 0.06 155)' },
  pending:   { uk: 'В обробці',    en: 'Pending',   color: 'oklch(0.50 0.12 65)', bg: 'oklch(0.96 0.04 75)'  },
  rejected:  { uk: 'Відхилено',    en: 'Rejected',  color: 'oklch(0.55 0.20 24)', bg: 'oklch(0.96 0.03 28)'  },
  cancelled: { uk: 'Скасовано',    en: 'Cancelled', color: MUTED,                 bg: 'oklch(0.95 0.01 258)' },
}

function categoryTitle(categoryId: string | undefined, locale: Locale): string | null {
  if (!categoryId) return null
  const c = data.categories.find(c => c.id === categoryId)
  return c ? c.title[locale] : null
}

export function DonorAccount({ locale, donorName, items, onOpenFamily }: Props) {
  const approvedTotal = items.filter(i => i.status === 'approved').reduce((s, i) => s + i.amount, 0)
  const pendingTotal  = items.filter(i => i.status === 'pending').reduce((s, i) => s + i.amount, 0)
  const familiesHelped = new Set(items.filter(i => i.status === 'approved').map(i => i.familyId)).size

  const t = locale === 'uk'
    ? {
        title: 'Мій кабінет',
        greeting: `Вітаємо, ${donorName}!`,
        given: 'Усього передано',
        pending: 'В обробці',
        families: 'Родин підтримано',
        history: 'Історія допомоги',
        empty: 'Ви ще не зробили жодного внеску. Перегляньте родини та підтримайте тих, кому потрібна допомога.',
        view: 'Переглянути родину',
      }
    : {
        title: 'My cabinet',
        greeting: `Welcome, ${donorName}!`,
        given: 'Total given',
        pending: 'Pending',
        families: 'Families helped',
        history: 'Support history',
        empty: 'You haven’t made any donations yet. Browse families and support those in need.',
        view: 'View family',
      }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 flex flex-col gap-8" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <div>
        <h1 className="text-2xl sm:text-3xl font-black" style={{ color: NAVY }}>{t.title}</h1>
        <p className="text-sm mt-1" style={{ color: MUTED }}>{t.greeting}</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <StatCard label={t.given} value={`$${approvedTotal}`} accent={GREEN} />
        <StatCard label={t.pending} value={`$${pendingTotal}`} accent={GOLD} />
        <StatCard label={t.families} value={`${familiesHelped}`} accent={BLUE} />
      </div>

      {/* History */}
      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-black" style={{ color: NAVY }}>{t.history}</h2>

        {items.length === 0 ? (
          <div className="px-5 py-6 rounded-2xl text-sm" style={{ backgroundColor: 'oklch(0.96 0.015 258)', color: MUTED }}>
            {t.empty}
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {items.map(item => {
              const status = STATUS_LABEL[item.status] ?? STATUS_LABEL.pending
              const cat = categoryTitle(item.categoryId, locale)
              return (
                <li
                  key={item.id}
                  className="flex items-center gap-3 p-3 rounded-2xl border-2"
                  style={{ borderColor: 'oklch(0.93 0.02 258)' }}
                >
                  <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0" style={{ backgroundColor: 'oklch(0.93 0.02 258)' }}>
                    {item.familyPhoto && (
                      <img src={item.familyPhoto} alt="" className="w-full h-full object-cover" loading="lazy" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate" style={{ color: NAVY }}>{item.familyName}</p>
                    <p className="text-xs mt-0.5" style={{ color: MUTED }}>
                      {cat ? `${cat} · ` : ''}{formatDate(item.createdAt, locale)}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="text-sm font-black" style={{ color: NAVY }}>${item.amount}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ color: status.color, backgroundColor: status.bg }}>
                      {status[locale]}
                    </span>
                  </div>

                  <button
                    onClick={() => onOpenFamily(item.familyId)}
                    className="ml-1 text-xs font-bold flex-shrink-0 hidden sm:block transition-colors"
                    style={{ color: BLUE }}
                    onMouseEnter={e => { e.currentTarget.style.opacity = '0.7' }}
                    onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}
                  >
                    {t.view} →
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="p-4 rounded-2xl" style={{ backgroundColor: 'oklch(0.97 0.012 75)', border: '2px solid oklch(0.93 0.02 258)' }}>
      <p className="text-xs font-semibold" style={{ color: MUTED }}>{label}</p>
      <p className="text-2xl font-black mt-1" style={{ color: accent }}>{value}</p>
    </div>
  )
}

function formatDate(iso: string, locale: Locale): string {
  try {
    return new Date(iso).toLocaleDateString(locale === 'uk' ? 'uk-UA' : 'en-US', {
      day: 'numeric', month: 'short', year: 'numeric',
    })
  } catch {
    return iso
  }
}
