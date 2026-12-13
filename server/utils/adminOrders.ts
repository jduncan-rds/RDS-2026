import type { ShipmentInfo } from './shipstation'

/**
 * Turns raw Supabase order rows into the plain-language shape the admin
 * dashboard shows. Money stays in cents; the page formats it.
 */

export const ORDER_SELECT = `
  id, status, total, tax_amount, shipping_amount, created_at, guest_email, shipping_address,
  order_items ( id, title_snapshot, image_url_snapshot, media_type, size, frame_name_snapshot, quantity, unit_price )
`

export interface OrderRow {
  id: string
  status: 'pending' | 'confirmed' | 'shipped' | 'complete'
  total: number
  tax_amount: number
  shipping_amount: number
  created_at: string
  guest_email: string | null
  shipping_address: Record<string, any> | null
  order_items: Array<{
    id: string
    title_snapshot: string
    image_url_snapshot: string | null
    media_type: 'original' | 'open_edition' | 'pod_paper' | 'pod_canvas' | 'simple'
    size: string | null
    frame_name_snapshot: string | null
    quantity: number
    unit_price: number
  }>
}

/**
 * How the order is getting to the customer:
 * - shipped:  ShipStation has a shipment (with tracking) for it
 * - waiting:  goes through ShipStation but hasn't shipped yet
 * - robert:   original painting only — Robert ships these himself
 * - unknown:  ShipStation isn't connected, so we can't tell
 */
export type ShippingState = 'shipped' | 'waiting' | 'robert' | 'unknown'

export interface AdminOrder {
  id: string
  shortId: string
  createdAt: string
  customerName: string
  email: string | null
  total: number
  /** What the customer paid minus sales tax — the "sales" number. */
  sales: number
  tax: number
  shippingCharged: number
  address: string[]
  items: Array<{ id: string; title: string; detail: string; quantity: number; price: number; image: string | null; isOriginal: boolean }>
  hasOriginal: boolean
  shippingState: ShippingState
  shipments: ShipmentInfo[]
}

const KIND_LABEL: Record<string, string> = {
  original: 'Original painting',
  open_edition: 'Print',
  pod_paper: 'Paper print',
  pod_canvas: 'Canvas print',
  simple: '',
}

export function shortOrderId(id: string): string {
  return id.slice(-8).toUpperCase()
}

function addressLines(addr: Record<string, any> | null): string[] {
  if (!addr) return []
  const a = addr.address ?? addr
  const lines: string[] = []
  if (addr.name) lines.push(addr.name)
  if (a.line1) lines.push(a.line1)
  if (a.line2) lines.push(a.line2)
  const city = [a.city, a.state, a.postal_code].filter(Boolean).join(', ')
  if (city) lines.push(city)
  if (a.country && a.country !== 'US') lines.push(a.country)
  return lines
}

export function shapeOrder(
  row: OrderRow,
  shipments: ShipmentInfo[] | null, // null = ShipStation not connected / lookup failed
): AdminOrder {
  const items = (row.order_items ?? []).map((i) => ({
    id: i.id,
    title: i.title_snapshot,
    detail: [KIND_LABEL[i.media_type], i.size ? `${i.size}"` : null, i.frame_name_snapshot ? `${i.frame_name_snapshot} frame` : null]
      .filter(Boolean)
      .join(' · '),
    quantity: i.quantity,
    price: i.unit_price,
    image: i.image_url_snapshot,
    isOriginal: i.media_type === 'original',
  }))
  const hasOriginal = items.some((i) => i.isOriginal)
  const hasShipStationItems = items.some((i) => !i.isOriginal)

  let shippingState: ShippingState
  if (!hasShipStationItems) shippingState = 'robert'
  else if (shipments === null) shippingState = 'unknown'
  else shippingState = shipments.length > 0 ? 'shipped' : 'waiting'

  return {
    id: row.id,
    shortId: shortOrderId(row.id),
    createdAt: row.created_at,
    customerName: row.shipping_address?.name ?? row.guest_email ?? 'Customer',
    email: row.guest_email,
    total: row.total,
    sales: row.total - (row.tax_amount ?? 0),
    tax: row.tax_amount ?? 0,
    shippingCharged: row.shipping_amount ?? 0,
    address: addressLines(row.shipping_address),
    items,
    hasOriginal,
    shippingState,
    shipments: shipments ?? [],
  }
}
