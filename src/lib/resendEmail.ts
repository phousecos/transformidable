import { APIError, type EmailAdapter, type SendEmailOptions } from 'payload'

// Payload email adapter for Resend's HTTPS API (https://resend.com/docs/api-reference/emails/send-email).
//
// Used on Cloudflare, where SMTP to Proton isn't possible (see payload.config.ts).
// Written here rather than using @payloadcms/email-resend because that adapter
// always sends `html`, `cc` and `bcc`, as empty strings when unset; most of this
// site's emails are plain text, and an empty HTML part can show as a blank
// message. This one sends only the fields that have a value.

type Address = string | { name?: string; address: string }

function formatAddress(a: Address): string {
  if (typeof a === 'string') return a
  return a.name ? `${a.name} <${a.address}>` : a.address
}

function addresses(value: unknown): string[] | undefined {
  if (!value) return undefined
  const list = (Array.isArray(value) ? value : [value]) as Address[]
  const out = list.map(formatAddress).filter(Boolean)
  return out.length ? out : undefined
}

function content(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined
  const s = String(value)
  return s.trim() ? s : undefined
}

export function resendEmailAdapter(args: {
  apiKey: string
  defaultFromAddress: string
  defaultFromName: string
}): EmailAdapter {
  const { apiKey, defaultFromAddress, defaultFromName } = args
  return () => ({
    name: 'resend',
    defaultFromAddress,
    defaultFromName,
    sendEmail: async (message: SendEmailOptions) => {
      const body: Record<string, unknown> = {
        from: message.from ? formatAddress(message.from as Address) : `${defaultFromName} <${defaultFromAddress}>`,
        to: addresses(message.to),
        subject: message.subject ?? '',
      }
      const optional = {
        cc: addresses(message.cc),
        bcc: addresses(message.bcc),
        reply_to: addresses(message.replyTo),
        html: content(message.html),
        text: content(message.text),
      }
      for (const [key, value] of Object.entries(optional)) if (value !== undefined) body[key] = value

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const raw = await res.text()
      let data: any
      try {
        data = raw ? JSON.parse(raw) : undefined
      } catch {
        data = undefined
      }
      if (res.ok && data?.id) return data
      // Resend's error body is { statusCode, name, message }, e.g. an unverified domain.
      const detail = data?.message ? `${data.name ?? 'error'} - ${data.message}` : raw.slice(0, 300)
      throw new APIError(`Resend ${res.status}: ${detail}`, res.status || 500)
    },
  })
}
