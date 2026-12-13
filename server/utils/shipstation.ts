/**
 * Read-only ShipStation lookups for the admin dashboard.
 *
 * We send orders to ShipStation with `orderNumber` = our Supabase order id
 * (see fulfillment.ts), so shipments come back keyed by that id. Nothing here
 * writes to ShipStation. When credentials are missing every function returns
 * null and the dashboard shows "tracking unavailable" instead of failing.
 */

export interface ShipmentInfo {
  shipDate: string // 'YYYY-MM-DD'
  carrier: string
  trackingNumber: string | null
  trackingUrl: string | null
}

interface RawShipment {
  orderNumber: string
  shipDate: string
  trackingNumber: string | null
  carrierCode: string | null
  voided: boolean
}

function authHeader(): string | null {
  const config = useRuntimeConfig()
  const key = config.shipstationApiKey as string | undefined
  const secret = config.shipstationApiSecret as string | undefined
  if (!key || !secret) return null
  return `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`
}

export function isShipStationConfigured(): boolean {
  return authHeader() !== null
}

const CARRIER_NAMES: Record<string, string> = {
  stamps_com: 'USPS',
  usps: 'USPS',
  ups: 'UPS',
  ups_walleted: 'UPS',
  fedex: 'FedEx',
  fedex_walleted: 'FedEx',
  dhl_express: 'DHL',
  canada_post: 'Canada Post',
}

function trackingUrlFor(carrierCode: string | null, tracking: string | null): string | null {
  if (!tracking) return null
  const t = encodeURIComponent(tracking)
  const c = (carrierCode ?? '').toLowerCase()
  if (c.includes('ups')) return `https://www.ups.com/track?tracknum=${t}`
  if (c.includes('fedex')) return `https://www.fedex.com/fedextrack/?trknbr=${t}`
  if (c.includes('dhl')) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${t}`
  if (c.includes('canada_post')) return `https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=${t}`
  // USPS is the default carrier (stamps_com is ShipStation's USPS account).
  return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${t}`
}

function toInfo(s: RawShipment): ShipmentInfo {
  const code = s.carrierCode ?? ''
  return {
    shipDate: (s.shipDate ?? '').slice(0, 10),
    carrier: CARRIER_NAMES[code] ?? (code ? code.replace(/_/g, ' ').toUpperCase() : 'Carrier'),
    trackingNumber: s.trackingNumber ?? null,
    trackingUrl: trackingUrlFor(s.carrierCode, s.trackingNumber),
  }
}

async function getShipments(params: Record<string, string>): Promise<RawShipment[] | null> {
  const auth = authHeader()
  if (!auth) return null

  const all: RawShipment[] = []
  // Small shop — a handful of pages at most. Cap it so a bad query can't loop.
  for (let page = 1; page <= 10; page++) {
    const qs = new URLSearchParams({ ...params, pageSize: '500', page: String(page) })
    const res = await fetch(`https://ssapi.shipstation.com/shipments?${qs}`, {
      headers: { Authorization: auth },
    })
    if (!res.ok) {
      console.error('[admin:shipstation] shipments lookup failed', res.status)
      return null
    }
    const body = (await res.json()) as { shipments: RawShipment[]; pages: number }
    all.push(...(body.shipments ?? []))
    if (page >= (body.pages ?? 1)) break
  }
  return all.filter((s) => !s.voided)
}

/**
 * Every (non-voided) shipment since `sinceDate` ('YYYY-MM-DD'), grouped by our
 * order id. One API call covers a whole dashboard page instead of one per order.
 */
export async function getShipmentsSince(
  sinceDate: string,
): Promise<Map<string, ShipmentInfo[]> | null> {
  const raw = await getShipments({ shipDateStart: sinceDate })
  if (!raw) return null
  const byOrder = new Map<string, ShipmentInfo[]>()
  for (const s of raw) {
    const list = byOrder.get(s.orderNumber) ?? []
    list.push(toInfo(s))
    byOrder.set(s.orderNumber, list)
  }
  return byOrder
}

/** Shipments for a single order. */
export async function getShipmentsForOrder(orderId: string): Promise<ShipmentInfo[] | null> {
  const raw = await getShipments({ orderNumber: orderId })
  if (!raw) return null
  // orderNumber is a prefix/contains match in ShipStation — keep exact matches only.
  return raw.filter((s) => s.orderNumber === orderId).map(toInfo)
}
