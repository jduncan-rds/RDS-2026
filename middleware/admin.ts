/**
 * Guards /admin pages. Not signed in → the Supabase module already redirects
 * to /login (see redirectOptions.include). Signed in but not an admin → 404,
 * so the dashboard isn't advertised. The real enforcement is server-side in
 * every /api/admin route; this just keeps non-admins from seeing empty pages.
 */
export default defineNuxtRouteMiddleware(async () => {
  const fetcher = useRequestFetch()
  try {
    await fetcher('/api/admin/me')
  } catch {
    return abortNavigation(createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true }))
  }
})
