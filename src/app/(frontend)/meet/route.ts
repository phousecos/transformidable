// betransformidable.com/meet: the short booking link used in outreach emails
// (December 10, 2026). It forwards to the booking page, so a change of booking
// tool is made here once and every email already sent keeps working.
//
// A route handler rather than a next.config redirect: the Proton address keeps
// its page key after "#", which a config redirect may encode or drop.
const BOOKING_PAGE =
  'https://calendar.proton.me/bookings#fR0ANJbvK-3X4GZvqPRnBogsgL7-IPcincykKlH45tc='

export const dynamic = 'force-dynamic'

export function GET() {
  // Temporary (302), so browsers and mail scanners don't cache it if the page moves.
  return new Response(null, {
    status: 302,
    headers: { Location: BOOKING_PAGE, 'Cache-Control': 'no-store' },
  })
}
