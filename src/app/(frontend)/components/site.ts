// Site-wide constants safe to import from server and client components.

// Where the advisory conversation page sends visitors to book
// (components/advisory/ConversationBooking.tsx). /meet (app/(frontend)/meet/
// route.ts) forwards to the Transformidable Proton Calendar booking page, so
// the Proton link is changed there, in one place. KADE's advisory emails use
// the same short link (admin → Messaging Settings → Booking URL).
export const BOOKING_URL = "https://betransformidable.com/meet";
