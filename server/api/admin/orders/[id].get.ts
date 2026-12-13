import { requireAdmin } from '../../../utils/admin'
import { createSupabaseAdmin } from '../../../utils/supabase'
import { getShipmentsForOrder } from '../../../utils/shipstation'
import { ORDER_SELECT, shapeOrder, type OrderRow } from '../../../utils/adminOrders'

// One order, with live shipment/tracking info from ShipStation.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)

  const id = getRouterParam(event, 'id') ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Order not found.' })
  }

  const supabase = createSupabaseAdmin()
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .eq('id', id)
    .neq('status', 'pending')
    .maybeSingle()

  if (error) {
    console.error('[admin:order] query failed', error)
    throw createError({ statusCode: 500, statusMessage: 'Could not load order.' })
  }
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Order not found.' })

  const shipments = await getShipmentsForOrder(id).catch(() => null)
  return { order: shapeOrder(data as OrderRow, shipments) }
})
