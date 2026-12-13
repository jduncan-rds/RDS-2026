/** Display helpers shared by the /admin pages. Money arrives in cents. */

export function formatMoney(cents: number, opts: { cents?: boolean } = {}): string {
  const dollars = cents / 100
  const showCents = opts.cents ?? false
  return dollars.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  })
}

/** "Dec 3" (adds the year if it isn't this year). */
export function formatShortDate(input: string): string {
  // Bare 'YYYY-MM-DD' keys are calendar days — parse at noon so no time zone
  // shift can move them to the neighboring day.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(input) ? new Date(`${input}T12:00:00`) : new Date(input)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

/** "2:45 PM" */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

/** "Saturday, December 13" */
export function formatLongDate(key: string): string {
  return new Date(`${key}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export const shippingStateLabel: Record<string, string> = {
  shipped: 'Shipped',
  waiting: 'Waiting to ship',
  robert: 'Robert ships',
  unknown: 'Paid',
}

export const shippingStateClass: Record<string, string> = {
  shipped: 'bg-sage/15 text-[#4f5f45] border-sage/40',
  waiting: 'bg-rust/10 text-rust border-rust/30',
  robert: 'bg-dusty-blue/15 text-[#48607a] border-dusty-blue/40',
  unknown: 'bg-brown/5 text-brown/70 border-brown/20',
}
