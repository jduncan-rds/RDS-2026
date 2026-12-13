import type { H3Event } from 'h3'
import { serverSupabaseUser } from '#supabase/server'
import { createSupabaseAdmin } from './supabase'

/**
 * Gate for every /api/admin/* route. Allows the request only when the caller
 * is signed in AND their account's email is in ADMIN_EMAILS AND that email has
 * been confirmed.
 *
 * The email is read from Supabase's auth record via the service role rather
 * than trusted from the JWT, and `email_confirmed_at` is required — otherwise
 * someone could sign up with an admin's address before the admin does and
 * get in without ever proving they own the inbox.
 *
 * Non-admins get a 404 (not 403) so the admin area isn't advertised.
 */
export async function requireAdmin(event: H3Event): Promise<{ email: string }> {
  const notFound = (reason: string) => {
    // The browser only ever sees a 404; the reason goes to the server log so a
    // locked-out admin can be diagnosed.
    console.warn(`[admin] access denied: ${reason}`)
    return createError({ statusCode: 404, statusMessage: 'Not found' })
  }

  const config = useRuntimeConfig()
  const allowed = String(config.adminEmails ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  if (allowed.length === 0) throw notFound('ADMIN_EMAILS is empty or not set')

  // serverSupabaseUser returns the JWT payload — the id is `.sub`, not `.id`.
  const jwt = await serverSupabaseUser(event).catch(() => null)
  const userId = jwt?.sub
  if (!userId) throw notFound('not signed in')

  const supabase = createSupabaseAdmin()
  const { data, error } = await supabase.auth.admin.getUserById(userId)
  const user = data?.user
  if (error || !user?.email) throw notFound('could not look up the signed-in account')
  if (!user.email_confirmed_at) throw notFound('account email is not confirmed')

  const email = user.email.toLowerCase()
  if (!allowed.includes(email)) throw notFound('signed-in email is not in ADMIN_EMAILS')

  return { email }
}
