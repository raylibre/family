// Shared option lists and field limits for the family profile / card / page.

export interface LocalizedOption {
  id: string
  uk: string
  en: string
}

/** Standard family needs (kept in sync with the card/profile tags). */
export const NEED_OPTIONS: LocalizedOption[] = [
  { id: 'housing',    uk: 'Оренда житла',           en: 'Housing rent' },
  { id: 'groceries',  uk: 'Продукти харчування',    en: 'Groceries' },
  { id: 'medical',    uk: 'Медична допомога',       en: 'Medical care' },
  { id: 'school',     uk: 'Шкільне приладдя',       en: 'School supplies' },
  { id: 'clothing',   uk: 'Дитячий одяг',           en: "Children's clothing" },
  { id: 'psychology', uk: 'Психологічна підтримка', en: 'Psychological support' },
  { id: 'utilities',  uk: 'Комунальні послуги',     en: 'Utilities' },
  { id: 'rehab',      uk: 'Реабілітація / протез',  en: 'Rehabilitation / prosthetics' },
]

/** Status of the defender the family is connected to. Mirrors the donor categories. */
export const MEMBER_STATUS_OPTIONS: LocalizedOption[] = [
  { id: 'died',     uk: 'Загинув',                en: 'Died in service' },
  { id: 'missing',  uk: 'Зник безвісти',          en: 'Missing in action' },
  { id: 'prisoner', uk: 'У полоні',               en: 'Prisoner of war' },
  { id: 'wounded',  uk: 'Поранений / інвалідність', en: 'Wounded / disabled' },
  { id: 'active',   uk: 'На службі',              en: 'Active service' },
]

export type PaymentKind = 'url' | 'card' | 'text'

export interface PaymentMethodType {
  type: string
  label: { uk: string; en: string }
  /** url = can open an app/link; card = copy a card number; text = copy details. */
  kind: PaymentKind
  placeholder: string
}

export const PAYMENT_METHOD_TYPES: PaymentMethodType[] = [
  { type: 'monobank_jar',       label: { uk: 'Monobank банка',        en: 'Monobank jar' },        kind: 'url',  placeholder: 'https://send.monobank.ua/jar/...' },
  { type: 'monobank_card',      label: { uk: 'Картка Monobank',       en: 'Monobank card' },       kind: 'card', placeholder: '0000 0000 0000 0000' },
  { type: 'privatbank_card',    label: { uk: 'Картка ПриватБанк',     en: 'PrivatBank card' },     kind: 'card', placeholder: '0000 0000 0000 0000' },
  { type: 'privatbank_envelope',label: { uk: 'ПриватБанк «конверт»',  en: 'PrivatBank envelope' }, kind: 'url',  placeholder: 'https://privatbank.ua/...' },
  { type: 'paypal',             label: { uk: 'PayPal',                en: 'PayPal' },              kind: 'url',  placeholder: 'https://paypal.me/... або email' },
  { type: 'swift',              label: { uk: 'SWIFT переказ',         en: 'SWIFT transfer' },      kind: 'text', placeholder: 'IBAN · SWIFT/BIC · отримувач' },
  { type: 'card',               label: { uk: 'Інша картка',           en: 'Other card' },          kind: 'card', placeholder: '0000 0000 0000 0000' },
]

export function paymentMeta(type: string): PaymentMethodType | undefined {
  return PAYMENT_METHOD_TYPES.find(p => p.type === type)
}

/** Field limits used for validation and helper text. */
export const LIMITS = {
  storyMin: 300,
  storyMax: 1500,
  memberBio: 600,
  memberName: 100,
  memberRank: 60,
  childName: 60,
  photosMin: 4,
  photosMax: 5,
  photoMaxBytes: 5 * 1024 * 1024,
  docsMax: 6,
  docMaxBytes: 10 * 1024 * 1024,
} as const

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp'
export const DOC_ACCEPT = 'application/pdf,image/jpeg,image/png'

/** Compute age in whole years from an ISO date string (yyyy-mm-dd). */
export function ageFromBirthday(birthday: string | null | undefined): number | undefined {
  if (!birthday) return undefined
  const d = new Date(birthday)
  if (isNaN(d.getTime())) return undefined
  const now = new Date()
  let age = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--
  return age >= 0 && age < 130 ? age : undefined
}
