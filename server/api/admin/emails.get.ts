import { requireAdmin } from '../../utils/admin'
import { getTodaysInbox } from '../../utils/gmail'

// Today's inbox for the dashboard. Never throws for Gmail problems — the
// panel just shows a friendly message so the rest of the page still works.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const tz = useRuntimeConfig().adminTimezone as string
  try {
    const emails = await getTodaysInbox(tz)
    if (emails === null) return { status: 'not_connected' as const, emails: [] }
    return { status: 'ok' as const, emails }
  } catch (err) {
    console.error('[admin:emails] Gmail lookup failed', err)
    return { status: 'error' as const, emails: [] }
  }
})
