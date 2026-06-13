// Per-method donation behavior: turn a family's configured payment method + the
// donor's chosen amount into the most comfortable action we can offer.
//
// The platform never moves money — these helpers only build deep links / copy
// payloads so the donor can transfer directly to the family. Where a rail lets
// us pre-fill the amount (PayPal, best-effort Monobank jar) we do; otherwise we
// surface a clean copy flow with the amount + a reference to include.

import type { PaymentMethod, Locale } from '@/../product/sections/donor-browse-and-connect/types'
import { paymentMeta } from './familyOptions'

/**
 * USD → UAH conversion rate (UAH per 1 USD).
 *
 * Amounts across the app are a USD "intent"; Ukrainian rails (Monobank /
 * PrivatBank) are in hryvnia, so we convert when pre-filling / instructing.
 * Configurable: bump this manually, or later wire it to the NBU rate API.
 */
export const USD_TO_UAH_RATE = 41

export function uahFromUsd(usd: number): number {
  return Math.round(usd * USD_TO_UAH_RATE)
}

export interface DonationContext {
  amountUsd: number
  familyName: string
  locale: Locale
}

export type MethodAction =
  | { kind: 'open'; url: string; amountUah?: number; amountUsd?: number; prefilled: boolean }
  | { kind: 'copy-card'; cardNumber: string; amountUah: number; reference: string }
  | { kind: 'copy-details'; lines: string[]; amountUsd: number; reference: string }

/** Short reference/comment the donor can include with the transfer. */
export function transferReference(ctx: DonationContext): string {
  const prefix = ctx.locale === 'uk' ? "Сім'я—Сім'ї" : 'Family-to-Family'
  return `${prefix} · ${ctx.familyName}`
}

const isHttpUrl = (v: string) => /^https?:\/\//i.test(v)

/** Build the best action for a given payment method + donation context. */
export function buildMethodAction(method: PaymentMethod, ctx: DonationContext): MethodAction {
  const value = method.value.trim()
  const kind = paymentMeta(method.type)?.kind ?? 'text'
  const amountUah = uahFromUsd(ctx.amountUsd)
  const reference = transferReference(ctx)

  switch (method.type) {
    case 'monobank_jar': {
      // The jar amount query param is not officially documented; we append it
      // best-effort. The bare link still opens the Monobank app/web either way.
      const base = isHttpUrl(value) ? value : `https://send.monobank.ua/jar/${value}`
      const sep = base.includes('?') ? '&' : '?'
      return { kind: 'open', url: `${base}${sep}a=${amountUah}`, amountUah, prefilled: true }
    }

    case 'paypal': {
      // paypal.me supports /<amount><CURRENCY> to pre-fill the request.
      if (isHttpUrl(value)) {
        const handle = value.replace(/^https?:\/\/(www\.)?paypal\.me\//i, '').split(/[/?#]/)[0]
        if (handle) {
          return { kind: 'open', url: `https://paypal.me/${handle}/${ctx.amountUsd}USD`, amountUsd: ctx.amountUsd, prefilled: true }
        }
        return { kind: 'open', url: value, prefilled: false }
      }
      if (value && !value.includes(' ') && !value.includes('@')) {
        return { kind: 'open', url: `https://paypal.me/${value}/${ctx.amountUsd}USD`, amountUsd: ctx.amountUsd, prefilled: true }
      }
      // Bare email or free-form — fall back to copy-details.
      return { kind: 'copy-details', lines: [value], amountUsd: ctx.amountUsd, reference }
    }

    case 'privatbank_envelope': {
      if (isHttpUrl(value)) return { kind: 'open', url: value, prefilled: false }
      return { kind: 'copy-card', cardNumber: value, amountUah, reference }
    }

    case 'monobank_card':
    case 'privatbank_card':
    case 'card':
      return { kind: 'copy-card', cardNumber: value, amountUah, reference }

    case 'swift':
      return { kind: 'copy-details', lines: splitDetails(value), amountUsd: ctx.amountUsd, reference }

    default:
      // Unknown type — respect the classifier kind, default to a copy flow.
      if (kind === 'url' && isHttpUrl(value)) return { kind: 'open', url: value, prefilled: false }
      if (kind === 'card') return { kind: 'copy-card', cardNumber: value, amountUah, reference }
      return { kind: 'copy-details', lines: splitDetails(value), amountUsd: ctx.amountUsd, reference }
  }
}

/** Split a free-form details blob (SWIFT etc.) into separate copyable lines. */
function splitDetails(value: string): string[] {
  return value
    .split(/[·\n]/)
    .map(s => s.trim())
    .filter(Boolean)
}
