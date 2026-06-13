import { NEED_OPTIONS, ageFromBirthday } from './familyOptions'
import type { Family, DonorCategory, FamilyNeed } from '@/../product/sections/donor-browse-and-connect/types'

/** Loose shape of a family_profiles row as returned by Supabase. */
export interface FamilyProfileRow {
  id: string
  family_name: string | null
  category_id: string
  photo_url: string | null
  gallery_photos: string[] | null
  story: string | null
  story_uk: string | null
  story_en: string | null
  child_name: string | null
  child_age: number | null
  children: { name?: string; birthday?: string; age?: string }[] | null
  card_number: string | null
  selected_needs: string[] | null
  custom_need: string | null
  whatsapp: string | null
  signal: string | null
  viber: string | null
  payment_methods: { type: string; value: string; label?: string }[] | null
}

/** Map a DB family_profiles row to the public `Family` shape used by the card & page. */
export function mapProfileToFamily(
  p: FamilyProfileRow,
  opts: { categories: DonorCategory[]; funded?: number },
): Family {
  const category = opts.categories.find(c => c.id === p.category_id)

  const needs: FamilyNeed[] = (p.selected_needs ?? [])
    .map(id => NEED_OPTIONS.find(n => n.id === id))
    .filter((n): n is typeof NEED_OPTIONS[number] => Boolean(n))
    .map(n => ({ id: n.id, label: { uk: n.uk, en: n.en } }))
  if (p.custom_need) needs.push({ id: 'custom', label: { uk: p.custom_need, en: p.custom_need } })

  const gallery = (p.gallery_photos && p.gallery_photos.length)
    ? p.gallery_photos
    : (p.photo_url ? [p.photo_url] : [])

  const firstChild = (p.children ?? [])[0]
  const childName = p.child_name ?? firstChild?.name ?? undefined
  const childAge = p.child_age ?? ageFromBirthday(firstChild?.birthday)

  return {
    id: p.id,
    name: p.family_name ?? 'Родина',
    photo: gallery[0] ?? p.photo_url ?? '',
    photos: gallery.length ? gallery : undefined,
    childName: childName || undefined,
    childAge: childAge,
    cardNumber: p.card_number ?? undefined,
    categoryId: p.category_id,
    monthlyTarget: category?.monthlyAmount ?? 250,
    currentlyFunded: opts.funded ?? 0,
    story: { uk: p.story_uk ?? p.story ?? '', en: p.story_en ?? p.story ?? '' },
    needs,
    whatsapp: p.whatsapp ?? undefined,
    signal: p.signal ?? undefined,
    viber: p.viber ?? undefined,
    paymentMethods: (p.payment_methods ?? []).filter(m => m.value),
  }
}
