# Moving to the J. Lynne Cloudflare account

One Payload instance for Transformidable and the J. Lynne library. It runs as
the existing **`jlynne-cms`** Worker in the **J. Lynne** Cloudflare account,
with its admin at **transformidable.net/admin** (jlynne.io/admin also works).

> **Since renamed.** The "J. Lynne account" is the one now called
> **Transformidable**, and the `jlynne-cms` Worker was renamed to
> **`transformidable`**, with its config in `wrangler.jsonc` (formerly
> `wrangler.jlynne.jsonc`). See "Rename the Worker" at the end. The steps below
> keep the old names as they were when they were done.

**Nothing is deleted along the way.**
- The current Transformidable Worker keeps running, untouched, until it's
  switched off on purpose later.
- On `jlynne-cms`, the code is replaced, but its D1 database and R2 bucket
  stay as they are. The import only reads them.
- Cloudflare keeps every deployed version of a Worker, so the old J. Lynne
  version can be restored from the Worker's **Deployments** tab.

## Status (10 Dec 2026)

Steps 1–4, 7, 8 and 10 are done: `jlynne-cms` runs this repo, serves
transformidable.net/admin, betransformidable.com and transformidable.media, the
J. Lynne library is imported (its 61 files are in Asset Files), KADE reads it
from transformidable.net with its own API client, and the old
`transformidable-cms` Worker is deleted. Still open: the rest of step 5,
step 9 (switching bookings to Proton), and the "Later" items.

## Where everything lives

| | Before | After |
| --- | --- | --- |
| Code | phousecos/transformidable, phousecos/jlynne-cms | phousecos/transformidable only (wrangler.jsonc). phousecos/jlynne-cms is archived |
| Worker | `transformidable-cms` (Transformidable account), `jlynne-cms` (J. Lynne account) | `transformidable` (formerly `jlynne-cms`), running this repo |
| Database | **Supabase Postgres** (Transformidable); D1 `jlynne-cms` (J. Lynne) | **Supabase Postgres**, the same database, reached through a Hyperdrive in the J. Lynne account |
| Files | R2 `transformidable-media` (Transformidable account); R2 `jlynne-cms` | R2 `transformidable-media` in the J. Lynne account. J. Lynne files go under `asset-files/` |
| Admin | cms.transformidablethinking.com, jlynne.io/admin | transformidable.net/admin. Other paths there redirect to the betransformidable.com home page. cms.transformidablethinking.com and jlynne.io are parked |
| Public site | transformidablethinking.com (Transformidable account) | **betransformidable.com** (this Worker). transformidablethinking.com keeps running on the old Worker until it's redirected |

> **The database is Supabase, outside Cloudflare.** It does not move in this
> step. Both Workers use the same database while they run side by side, so
> content edited in either admin appears in both. Moving off Supabase is a
> separate, later project.

What the J. Lynne library becomes in this instance:

| jlynne.io | here |
| --- | --- |
| `assets` | `assets` (same fields, same `/api/assets/current` lookup) |
| `media` | `asset-files` (Transformidable already has a `media`) |
| `users`, role Admin | `users` (same email and password) |
| `users`, role Editor | `users`, only if you choose: see step 7 |
| `users`, role Reader (KADE) | `api-clients`, with a new key: see step 8 |

## 0. Order of merges, and why

Every build runs `src/migrate.ts`, which updates the Supabase database to
match the code being built. Both accounts will build against that one
database, so code that doesn't know about the new tables must never be built
against it again.

Done. Moot since the old Worker was deleted in step 10.

- [x] Merge the Advisory PR into `main` first, then this PR.
- [x] In the **Transformidable** account, open Workers & Pages →
      `transformidable-cms` → Settings → Build. Turn off builds for branches
      other than `main` (non-production builds), or remove `POSTGRES_URL` from
      them.

This PR also makes migrate.ts **stop** a build whose schema push would drop a
table or column, rather than going ahead. It also stops clearing Articles and
Podcast Episodes version history on every build. Both have overrides for the
rare build that needs them (`ALLOW_SCHEMA_DROPS=true`,
`MIGRATE_TRUNCATE_VERSIONS=true`). Builds of older code don't have these
protections, which is why the order above matters.

## 1. File storage in the J. Lynne account

- [x] J. Lynne account → R2 → **Create bucket** `transformidable-media`.
- [x] Copy the files from the Transformidable account's `transformidable-media`
      into it. Done 29 Oct 2026: 26 objects, sizes and checksums verified. The
      source was only read.

You don't need to copy `jlynne-cms` by hand. The import in step 7 copies its
61 files (7 MB).

## 2. Database connection (Hyperdrive)

- [x] J. Lynne account → Storage & Databases → Hyperdrive → **Create**.
      Use the same Supabase **Session pooler** connection string as the
      Transformidable account's Hyperdrive (`…pooler.supabase.com:5432`).
- [x] Put the new Hyperdrive's ID in `wrangler.jlynne.jsonc`
      (`ccad495920d74de8933471385e2ba4b6`). The ID isn't secret.

## 3. The domain

- [x] **transformidable.net** is active in the J. Lynne account and attached to
      the `jlynne-cms` Worker, next to jlynne.io. The config lists both, so
      deploys keep them attached. Both are admin-only.
- [x] **betransformidable.com** (and `www.`) is the public website. The config
      attaches both on the next deploy. If the domain already has a website
      record (an A or CNAME record for `betransformidable.com` or `www`), the
      deploy stops with "already has externally managed DNS records". Delete
      those two records in DNS and rerun the build. Leave the email (MX/TXT)
      records alone.
- [x] Change the build variable `NEXT_PUBLIC_SITE_URL` to
      `https://betransformidable.com`. It sets canonical links, the sitemap and
      email links, and is read at build time.

## 4. Switch `jlynne-cms` to this code

From this step on, jlynne.io runs this code. Do steps 4–8 in one sitting:

- **KADE:** its old key stops working at this step and works again after step 8.
- **Library:** jlynne.io/admin shows an empty library until step 7.

J. Lynne account → Workers & Pages → `jlynne-cms` → Settings → **Build**:

- [x] Change the connected repository from `phousecos/jlynne-cms` to
      `phousecos/transformidable`, branch `main`. Otherwise a push to
      jlynne-cms would put the old code back.
- Build command: `npx opennextjs-cloudflare build --config wrangler.jlynne.jsonc`
- Deploy command: `npx opennextjs-cloudflare deploy --config wrangler.jlynne.jsonc -- --keep-vars`
- The account is already on **Workers Paid**, which the bundle size needs.

**Build variables** (the build runs migrations):

| Name | Value |
| --- | --- |
| `POSTGRES_URL` | Supabase Session pooler URL, the same one the J. Lynne Hyperdrive uses |
| `PAYLOAD_SECRET` | A new value from `openssl rand -hex 32`. Use the same value for the build variable and the runtime secret. |
| `NEXT_PUBLIC_SERVER_URL` | `https://transformidable.net` |
| `NEXT_PUBLIC_SITE_URL` | `https://betransformidable.com` |

**Runtime variables and secrets** (Settings → Variables and Secrets):
- Set the four above. `PAYLOAD_SECRET` *replaces* the old J. Lynne value.
- Email: `SMTP_HOST=smtp.protonmail.ch`, `SMTP_PORT=587`, `SMTP_SECURE=false`,
  `SMTP_USER` (the Proton address), and `SMTP_PASS` (a **new** Proton SMTP token,
  so the current site's token isn't touched). Also `EMAIL_FROM` and
  `CONTACT_NOTIFY_EMAIL`. Without these, email isn't sent, and nothing else
  fails.
- `CRON_SECRET`: a new value from `openssl rand -hex 32`.
- `SYNDICATE_…`: optional. If they're left out, syndication is skipped and logged.

**New secrets are fine.**
- With a new `PAYLOAD_SECRET`, everyone signs in again with the same
  password, since passwords don't depend on it. Only API keys made under the
  old secret stop working, and KADE gets a new one in step 8.
- Set the `jlynne-cms` secrets at switch time, not before. Changing them on
  the running old library would sign everyone out and break KADE's current
  key early.
- Paste generated values straight into the dashboard.
- `PUBLIC_DOWNLOAD_BASE_URL` is set in `wrangler.jlynne.jsonc`.

Then trigger a build (Deployments → **Retry** / redeploy, or push to `main`).

There is no cron on this Worker yet. The Transformidable Worker still sends the
daily digest, and two schedulers would send it twice.

**To roll back:** Deployments → pick the last J. Lynne version → **Rollback**.
Then reconnect the jlynne-cms repo. The old D1 and R2 were never changed.
The old library would need fresh sign-ins and a new KADE key, but passwords
still work.

## 5. First check

- [x] Open **transformidable.net/admin** and sign in with your existing
      Transformidable account. It's the same database, so the same login.
- [ ] Check that Case Files, Publications and Media all open, and that an image
      loads.
- [ ] The sidebar should have a **Advisory** group (Assets, Asset Files,
      API Clients) and **Advisory Bookings**, all empty for now.

## 6. (Nothing to freeze)

The old library stopped taking edits when step 4 replaced its code, so the
import in step 7 copies everything it ever held.

## 7. Copy the J. Lynne library

Done. The import route and its `jlynne-cms` D1 and R2 bindings have since been
removed from the code, so the steps below can't be rerun.

Signed in at transformidable.net/admin as an admin:

- [x] Open **transformidable.net/api/admin/import-jlynne**. This is a dry run:
      it lists every file, asset and person it would copy, and changes nothing.
      It also lists the J. Lynne items in Transformidable's **Documents**
      collection (`jlynneDocuments`) for you to review later. Those aren't
      changed.
- [x] To copy, open the browser console on that page and run:

  ```js
  await (await fetch('/api/admin/import-jlynne', { method: 'POST' })).json()
  ```

  It's safe to run again. Anything already copied is skipped, never overwritten.

People: J. Lynne **admins** are copied with the same email and password (you
already have an account here, so you're skipped). **Editors** (Ben) aren't
copied by default, because every person in this admin has full access to all
Transformidable content. To copy them anyway, use
`/api/admin/import-jlynne?includeEditors=1` in both the dry run and the copy.

## 8. KADE

KADE's old key belonged to jlynne.io and doesn't carry over.

- [x] transformidable.net/admin → Advisory → **API Clients** → Create
      `KADE Analytics` → tick **Enable API Key** → Save → copy the key into
      KADE.
- [x] Update KADE's settings:
  - Base URL: `https://transformidable.net` (not jlynne.io, which is parked)
  - Header: `Authorization: api-clients API-Key <key>` (was `users API-Key`)
  - Files: `/api/asset-files/…` (was `/api/media/…`)
  - `/api/assets` and `/api/assets/current` are unchanged.

API clients can read Assets, Asset Files and the messaging copy (Message
Templates, Message Snippets, Senders, Messaging Settings) and nothing else. They can't open
the admin, and they see only published Transformidable content, like a visitor.

## 9. Advisory bookings (Proton, replaces Cal.com)

Cal.com is no longer used. /advisory/conversation emails the intake, then
links to betransformidable.com/meet (`BOOKING_URL` in
`src/app/(frontend)/components/site.ts`), which forwards to the
Transformidable Proton Calendar booking page (`src/app/(frontend)/meet/route.ts`). Proton has no webhook, so the
Cal.com webhook route is gone and **Advisory Bookings** gets no new entries;
it keeps the earlier Cal.com bookings. No `CAL_WEBHOOK_SECRET` is needed.

- [ ] Book a test conversation from /advisory/conversation: the intake email
      arrives (with any `?cohort=` tag), and the booking shows in Proton.
- [x] transformidable.net/admin → **Messaging Settings → Booking URL**: set to
      `https://betransformidable.com/meet`. KADE adds cohort and UTM tags to
      it; /meet drops them and sends the clean Proton link, so the booking
      page opens either way.

## 10. Retire the Transformidable account's Worker

`jlynne-cms` takes over what the old Worker still does:
- **transformidable.media** (with `www.`): every page redirects permanently to
  the same path on betransformidable.com. `/api` still answers.
- **The digest:** the `0 13 * * *` cron is in `wrangler.jlynne.jsonc`.
- **transformidablethinking.com is parked.** It isn't served by `jlynne-cms`,
  and deleting the old Worker takes it offline.

Steps:
1. [x] In the **transformidable.media** zone (J. Lynne account), delete the
       website records (A, AAAA, CNAME) for the root domain and `www`. Leave MX
       and TXT. The deploy creates its own records, and stops if it finds
       existing ones ("already has externally managed DNS records").
2. [x] Merge the PR with these changes, and check the build attached
       transformidable.media.
3. [x] Delete the Transformidable account's `transformidable-cms` Worker. Do it
       soon after step 2, because until then both Workers send the digest.

Deleting that Worker doesn't touch the database (Supabase) or its R2 bucket.
Its Hyperdrive and bucket can be removed later, once you no longer need them
as a fallback.

## Later (separate steps, nothing deleted)

- **Email for the site** goes through Resend, because Proton's SMTP server
  refuses connections from Cloudflare (see docs/cloudflare-migration.md).
  - [x] resend.com → add the domain `betransformidable.com` and add the DNS
        records Resend lists (DKIM, plus SPF and MX on its `send.` subdomain)
        in the betransformidable.com zone. They don't touch Proton's records.
        Wait for Resend to show the domain as Verified.
  - [x] Resend → API Keys → create one with **Sending access**, limited to
        betransformidable.com.
  - [x] `jlynne-cms` → Settings → Variables and Secrets: add `RESEND_API_KEY`
        as a **Secret**, and set `EMAIL_FROM=hello@betransformidable.com`. The
        `SMTP_*` settings can stay; Resend is used when its key is set.
  - [x] Submit /advisory/conversation and check the intake email arrives. A
        failure shows in the Worker's logs as `Resend 4xx: …` with the reason.
- **Leftovers:** the `jlynne-cms` D1 database and R2 bucket were deleted on
  10 Dec 2026, after the build without the import deployed; their contents live
  on in Supabase and in `transformidable-media` under `asset-files/`. The
  phousecos/jlynne-cms repo is archived. Keep `transformidable-media` and
  the `supabase` Hyperdrive in this account: the live Worker uses them. The old
  Transformidable account's Hyperdrive is already gone; its own
  `transformidable-media` bucket, if that account still exists, is the old copy.

## Parked domains

cms.transformidablethinking.com and jlynne.io are parked: nothing is served at
them. The app no longer sends them anywhere; detaching them is a dashboard step.

- [x] Check KADE's base URL is `https://transformidable.net` (step 8). It stops
      working on jlynne.io once that domain is detached.
- [x] **jlynne.io:** J. Lynne account → Workers & Pages → `jlynne-cms` →
      Settings → Domains & Routes → remove `jlynne.io`. Leave its MX and TXT
      records if the domain receives email.
- [x] **cms.transformidablethinking.com:** went offline when the
      `transformidable-cms` Worker was deleted (step 10).
- [x] Remove the parked domains from the CSRF list in
      `src/payload.config.ts` (jlynne.io, cms.transformidablethinking.com,
      transformidablethinking.com, cms.transformidable.media).

transformidable.net keeps its MX, SPF, DKIM and DMARC records for sending
email; the Worker's custom domain only answers web traffic.

## Rename the Worker (`jlynne-cms` → `transformidable`)

The name `jlynne-cms` no longer fit, so the Worker is renamed in place. A rename
keeps the Worker's ID, so its domains, secrets and variables, cron, R2 and
Hyperdrive bindings and Git connection stay as they are. Nothing else calls it
by name: `briefings` and `academy` (repo phousecos/webinar) have no binding to
it; the binding goes the other way, from this Worker to them.

In the repo (merged with this change): `wrangler.jlynne.jsonc` became
`wrangler.jsonc` with `"name": "transformidable"` and the
`WORKER_SELF_REFERENCE` binding pointing at `transformidable`. The old
`wrangler.jsonc` for the deleted `transformidable-cms` Worker is gone, and so
is the `deploy:cf:jlynne` script (`npm run deploy:cf` deploys it).

Do these together, at a quiet time. Until the new build deploys, the running
version's self-binding still names `jlynne-cms`, so page refreshes after
content edits may lag for those few minutes; the site keeps serving.

- [ ] Transformidable account → Workers & Pages → `jlynne-cms` → Settings →
      **Build**: set the build command to `npx opennextjs-cloudflare build`
      and the deploy command to `npx opennextjs-cloudflare deploy -- --keep-vars`.
- [ ] Same Worker → Settings → General → rename it to `transformidable`.
- [ ] Right away, merge the PR with the rename. The build should deploy to
      `transformidable`. If it fails on a name mismatch, check the rename
      saved and retry the build. If Workers Builds opens its own PR to change
      the name back to `jlynne-cms`, close it.
- [ ] Check transformidable.net/admin and betransformidable.com load, and the
      Worker's Settings → Domains & Routes still lists all five domains.
- [ ] Next day after 13:00 UTC: the digest cron ran (the Worker's logs).
