/**
 * Read-only Gmail access for the dashboard's "Emails today" panel.
 *
 * Uses the `gmail.metadata` scope: sender, subject, date and read/unread only.
 * Message bodies are never fetched, and nothing can be sent, changed or
 * deleted. The refresh token is obtained once with `scripts/gmail-auth.ts`.
 */
import { dayKey } from './dates'

export interface InboxEmail {
  id: string
  receivedAt: string // ISO
  fromName: string
  fromEmail: string
  subject: string
  unread: boolean
  viaWebsiteForm: boolean
  gmailUrl: string
}

function gmailConfig() {
  const config = useRuntimeConfig()
  const clientId = config.gmailClientId as string | undefined
  const clientSecret = config.gmailClientSecret as string | undefined
  const refreshToken = config.gmailRefreshToken as string | undefined
  const mailbox = config.gmailMailbox as string
  if (!clientId || !clientSecret || !refreshToken) return null
  return { clientId, clientSecret, refreshToken, mailbox }
}

export function isGmailConfigured(): boolean {
  return gmailConfig() !== null
}

// Access tokens last ~1 hour; reuse one across requests on a warm instance.
let cachedToken: { value: string; expiresAt: number } | null = null

async function accessToken(cfg: NonNullable<ReturnType<typeof gmailConfig>>): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: cfg.refreshToken,
      grant_type: 'refresh_token',
    }),
  })
  if (!res.ok) throw new Error(`Gmail token refresh failed (${res.status})`)
  const body = (await res.json()) as { access_token: string; expires_in: number }
  cachedToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 }
  return body.access_token
}

/** Parse `"Jane Doe" <jane@x.com>` into name + address. */
function parseAddress(header: string): { name: string; email: string } {
  const m = header.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
  if (m) return { name: m[1]!.trim() || m[2]!.trim(), email: m[2]!.trim() }
  return { name: header.trim(), email: header.trim() }
}

/**
 * Inbox messages received today (in `timeZone`), newest first. Returns null
 * when Gmail isn't configured.
 */
export async function getTodaysInbox(timeZone: string): Promise<InboxEmail[] | null> {
  const cfg = gmailConfig()
  if (!cfg) return null
  const token = await accessToken(cfg)
  const headers = { Authorization: `Bearer ${token}` }
  const api = 'https://gmail.googleapis.com/gmail/v1/users/me'

  // The metadata scope doesn't allow search queries, so list the newest inbox
  // messages and keep the ones from today. 50 is plenty for one day here.
  const listRes = await fetch(`${api}/messages?labelIds=INBOX&maxResults=50`, { headers })
  if (!listRes.ok) throw new Error(`Gmail list failed (${listRes.status})`)
  const list = (await listRes.json()) as { messages?: Array<{ id: string }> }

  const today = dayKey(new Date(), timeZone)
  const params = 'format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Reply-To'
  const messages = await Promise.all(
    (list.messages ?? []).map(async ({ id }) => {
      const res = await fetch(`${api}/messages/${id}?${params}`, { headers })
      if (!res.ok) return null
      return (await res.json()) as {
        id: string
        internalDate: string
        labelIds?: string[]
        payload?: { headers?: Array<{ name: string; value: string }> }
      }
    }),
  )

  const emails: InboxEmail[] = []
  for (const msg of messages) {
    if (!msg) continue
    const received = new Date(Number(msg.internalDate))
    if (dayKey(received, timeZone) !== today) continue

    const header = (n: string) =>
      msg.payload?.headers?.find((h) => h.name.toLowerCase() === n.toLowerCase())?.value ?? ''
    const from = parseAddress(header('From'))
    const replyTo = header('Reply-To') ? parseAddress(header('Reply-To')) : null
    // Website contact-form messages are sent by the site itself with the
    // visitor in Reply-To — show the visitor, not the site's sender address.
    const siteDomain = cfg.mailbox.split('@')[1]?.toLowerCase() ?? ''
    const viaWebsiteForm = !!replyTo && from.email.toLowerCase().endsWith(`@${siteDomain}`)
    const subject = header('Subject') || '(no subject)'
    const sender = viaWebsiteForm ? replyTo! : from

    emails.push({
      id: msg.id,
      receivedAt: received.toISOString(),
      fromName: viaWebsiteForm ? subject.replace(/^New message from\s+/i, '') || sender.name : sender.name,
      fromEmail: sender.email,
      subject,
      unread: (msg.labelIds ?? []).includes('UNREAD'),
      viaWebsiteForm,
      gmailUrl: `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(cfg.mailbox)}#inbox/${msg.id}`,
    })
  }
  return emails.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
}
