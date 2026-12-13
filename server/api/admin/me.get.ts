import { requireAdmin } from '../../utils/admin'

// Used by the admin route middleware to decide whether to show /admin pages.
export default defineEventHandler(async (event) => {
  const { email } = await requireAdmin(event)
  return { email }
})
