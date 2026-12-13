/**
 * One-time helper: get a Gmail refresh token for the admin dashboard's
 * "Emails today" panel.
 *
 *   npx tsx scripts/gmail-auth.ts
 *
 * Needs GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env (a Google Cloud OAuth
 * client of type "Desktop app", in the robertduncanfineart.com Workspace, with
 * the Gmail API enabled and the consent screen set to "Internal").
 *
 * Opens a sign-in link; sign in AS the mailbox (GMAIL_MAILBOX, default
 * contact@robertduncanfineart.com) and click Allow. The script then prints a
 * GMAIL_REFRESH_TOKEN line to paste into .env (and later Vercel).
 *
 * Scope is gmail.metadata: sender/subject/date only — no message bodies, and
 * no ability to send, change or delete anything.
 */
import 'dotenv/config'
import http from 'node:http'

const clientId = process.env.GMAIL_CLIENT_ID
const clientSecret = process.env.GMAIL_CLIENT_SECRET
const mailbox = process.env.GMAIL_MAILBOX ?? 'contact@robertduncanfineart.com'
if (!clientId || !clientSecret) {
  console.error('Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env first.')
  process.exit(1)
}

const PORT = 53682
const redirectUri = `http://127.0.0.1:${PORT}/callback`
const authUrl =
  'https://accounts.google.com/o/oauth2/v2/auth?' +
  new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/gmail.metadata',
    access_type: 'offline',
    prompt: 'consent', // always return a refresh token
    login_hint: mailbox,
  })

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', redirectUri)
  if (url.pathname !== '/callback') {
    res.writeHead(404).end()
    return
  }
  const code = url.searchParams.get('code')
  if (!code) {
    res.writeHead(400).end(`Sign-in failed: ${url.searchParams.get('error') ?? 'no code'}`)
    server.close()
    return
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })
  const body = (await tokenRes.json()) as { refresh_token?: string; error?: string }
  if (!body.refresh_token) {
    res.writeHead(500).end('No refresh token returned — see the terminal.')
    console.error('Token exchange failed:', body)
  } else {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Done! You can close this tab and go back to the terminal.')
    console.log('\nAdd this line to .env (and to Vercel when deploying):\n')
    console.log(`GMAIL_REFRESH_TOKEN=${body.refresh_token}\n`)
  }
  server.close()
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\nOpen this link and sign in as ${mailbox}:\n\n${authUrl}\n`)
})
