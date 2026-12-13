import { requireAdmin } from '../../utils/admin'
import { createSupabaseAdmin } from '../../utils/supabase'
import { getShipmentsSince, isShipStationConfigured } from '../../utils/shipstation'
import { ORDER_SELECT, shapeOrder, type OrderRow } from '../../utils/adminOrders'
import { addDays, dayKey, weekday } from '../../utils/dates'

/**
 * Everything the dashboard Home screen needs in one request: sales totals for
 * today / this week / this month, a 30-day daily series, recent orders with
 * shipping status, and a short "needs attention" list.
 *
 * "Sales" = what customers paid minus sales tax (shipping included). Pending
 * orders (abandoned or in-progress checkouts) are never counted.
 */

const CHART_DAYS = 30
const WAITING_TOO_LONG_DAYS = 3
const ORIGINAL_ALERT_DAYS = 14

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const tz = useRuntimeConfig().adminTimezone as string

  const today = dayKey(new Date(), tz)
  const monthPrefix = today.slice(0, 7)
  const weekStart = addDays(today, -weekday(today)) // Sunday
  const chartStart = addDays(today, -(CHART_DAYS - 1))
  const supabase = createSupabaseAdmin()
  // 30-day chart, this week and this month all fall inside the last ~31 days.
  // Fetch a little wider than that (UTC vs local day edges) and bucket below.
  const since = new Date(Date.now() - (CHART_DAYS + 3) * 86_400_000)
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .neq('status', 'pending')
    .gte('created_at', since.toISOString())
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[admin:summary] orders query failed', error)
    throw createError({ statusCode: 500, statusMessage: 'Could not load orders.' })
  }

  // Shipments can't predate their order, so starting the lookup a day before
  // the oldest fetched order guarantees an unshipped-looking order really is.
  const shipmentsByOrder = await getShipmentsSince(addDays(dayKey(since, tz), -1)).catch(() => null)
  const orders = ((data ?? []) as OrderRow[]).map((row) =>
    shapeOrder(row, shipmentsByOrder ? (shipmentsByOrder.get(row.id) ?? []) : null),
  )

  // --- Totals + daily series ---
  const daily = new Map<string, { sales: number; orders: number }>()
  for (let i = 0; i < CHART_DAYS; i++) daily.set(addDays(chartStart, i), { sales: 0, orders: 0 })

  const totals = {
    today: { sales: 0, orders: 0 },
    week: { sales: 0, orders: 0 },
    month: { sales: 0, orders: 0 },
  }
  for (const o of orders) {
    const key = dayKey(new Date(o.createdAt), tz)
    const bump = (t: { sales: number; orders: number }) => {
      t.sales += o.sales
      t.orders += 1
    }
    if (key === today) bump(totals.today)
    if (key >= weekStart && key <= today) bump(totals.week)
    if (key.startsWith(monthPrefix)) bump(totals.month)
    const d = daily.get(key)
    if (d) bump(d)
  }

  // --- Needs attention ---
  const attention: Array<{ kind: 'original' | 'late'; orderId: string; text: string }> = []
  for (const o of orders) {
    const ageDays = (Date.now() - new Date(o.createdAt).getTime()) / 86_400_000
    if (o.hasOriginal && ageDays <= ORIGINAL_ALERT_DAYS) {
      for (const item of o.items.filter((i) => i.isOriginal)) {
        attention.push({
          kind: 'original',
          orderId: o.id,
          text: `Original sold: "${item.title}" to ${o.customerName}. Robert ships this one.`,
        })
      }
    }
    if (o.shippingState === 'waiting' && ageDays >= WAITING_TOO_LONG_DAYS) {
      attention.push({
        kind: 'late',
        orderId: o.id,
        text: `${o.customerName}'s order hasn't shipped yet (${Math.floor(ageDays)} days since they ordered).`,
      })
    }
  }

  return {
    today,
    timezone: tz,
    totals,
    daily: Array.from(daily, ([date, v]) => ({ date, ...v })),
    recentOrders: orders.slice(0, 8),
    attention,
    shipStationConnected: isShipStationConfigured() && shipmentsByOrder !== null,
  }
})
