import { requireAdmin } from '../../../utils/admin'
import { createSupabaseAdmin } from '../../../utils/supabase'
import { getShipmentsSince } from '../../../utils/shipstation'
import { ORDER_SELECT, shapeOrder, type OrderRow } from '../../../utils/adminOrders'
import { addDays, dayKey } from '../../../utils/dates'

/**
 * Orders list for the dashboard. `?q=` searches customer name and email.
 * Returns the 50 most recent matches with shipping status from ShipStation.
 */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const tz = useRuntimeConfig().adminTimezone as string

  // Keep only characters that are safe inside a PostgREST or() filter.
  const q = String(getQuery(event).q ?? '')
    .replace(/[^\p{L}\p{N}\s@.\-']/gu, '')
    .trim()
    .slice(0, 100)

  const supabase = createSupabaseAdmin()
  let query = supabase
    .from('orders')
    .select(ORDER_SELECT)
    .neq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(50)

  if (q) {
    // Double-quoted so spaces/periods in the term can't be read as filter syntax.
    const pattern = `"%${q}%"`
    query = query.or(`guest_email.ilike.${pattern},shipping_address->>name.ilike.${pattern}`)
  }

  const { data, error } = await query
  if (error) {
    console.error('[admin:orders] query failed', error)
    throw createError({ statusCode: 500, statusMessage: 'Could not load orders.' })
  }

  const rows = (data ?? []) as OrderRow[]
  const oldest = rows.at(-1)?.created_at
  // Shipments can't predate their order: start the lookup a day before the
  // oldest order on this page so every shipment for these orders is included.
  const shipments = oldest
    ? await getShipmentsSince(addDays(dayKey(new Date(oldest), tz), -1)).catch(() => null)
    : null

  return {
    orders: rows.map((row) => shapeOrder(row, shipments ? (shipments.get(row.id) ?? []) : null)),
  }
})
