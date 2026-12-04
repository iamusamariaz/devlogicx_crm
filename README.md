# Devlogicx CRM

A complete Digital Agency CRM & Business Management System built with **Next.js (App Router) + TypeScript + Tailwind CSS v4 + Supabase (PostgreSQL, Auth, Storage, RLS)**.

Every module is backed by real, persistent database storage with row-level security — there is no mock data.

## Modules

| Area | Features |
|---|---|
| Dashboard | 12 real KPIs, revenue/funnel/status/service/team charts, date filters (today → custom range) |
| Leads | Table + Kanban with drag-and-drop, full CRUD, activity timeline, CSV export, duplicate detection, convert-to-client |
| Clients | CRUD, tabbed profiles (overview/projects/invoices/payments/activities/notes), portal access |
| Projects | CRUD, Kanban, milestones, team members, comments |
| Tasks | CRUD, Kanban, checklists, comments, time logging |
| Proposals | Line-item builder, status flow (draft → sent → viewed → accepted/rejected), print/PDF, convert to project |
| Invoices | Line-item builder, partial payments, payment history, print/PDF, status flow incl. overdue |
| Expenses | Categories, vendors, projects, multi-currency with stored exchange rates |
| Team | Employee directory, roles, departments, workload stats, invite/edit/deactivate |
| Calendar | Month/week/day/agenda views, event CRUD linked to clients/projects/leads |
| Files | Private `crm-files` bucket, client/project association, internal vs client visibility, signed-URL downloads |
| Tickets | Ticketing with internal notes vs client-visible replies, first-response tracking, status flow |
| Reports | Date-range + country/service/employee filters, charts, CSV exports (leads/revenue/expenses/projects) |
| Settings | Profile & password, company/financial defaults, services & departments, automation rules |
| Client Portal | Separate `/portal` app for client-role users: dashboard, projects, invoices, files, support, profile |
| Automation | Inline notification hooks + scheduled engine via `/api/cron/automation` |

## Roles & Permissions

9 roles (`super_admin`, `admin`, `sales_manager`, `sales_rep`, `project_manager`, `developer`, `designer`, `accountant`, `client`) enforced in three layers:

1. **UI** — navigation/buttons hidden per permission matrix (`src/lib/rbac.ts`).
2. **Server actions** — `assertPermission()` throws before any write (`src/lib/auth.ts`).
3. **Database RLS** — policies in `supabase/migrations/0002_rls.sql`; client-role users can only see rows tied to their linked `clients.portal_user_id`.

## Setup

### 1. Environment variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Where to get it | Used for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | All Supabase access |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API | Browser + server (RLS applies) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → `service_role` | Team invites, portal user creation, cron automations. **Server-only.** |
| `DATABASE_URL` | Supabase → Project Settings → Database (session pooler URI) | Applying migrations (`scripts-migrate.mjs`) |
| `NEXT_PUBLIC_SITE_URL` | e.g. `http://localhost:3000` | Auth redirect links |
| `CRON_SECRET` | Any random string | Protects `/api/cron/automation` |

> Newer Supabase projects often need the **IPv4 pooler host** (`aws-1-<region>.pooler.supabase.com`) for `DATABASE_URL` — direct `db.<ref>.supabase.co` resolves to IPv6 only.

### 2. Install & run

```bash
npm install
npm run dev
```

### 3. Apply database migrations

```bash
export $(grep -E '^DATABASE_URL' .env.local | head -1)
node scripts-migrate.mjs
```

This applies, in order: `0001` schema (32 tables + enums + triggers), `0002` RLS policies + helpers + numbering RPCs, `0003` private storage bucket `crm-files`, `0004` base seed (departments, 20 services, currencies, expense categories, company settings, automation rules), `0005` project comments, `0006` ticket numbering. Applied versions are tracked in `public.schema_migrations`.

### 4. Auth settings (Supabase dashboard)

- **Authentication → URL Configuration**: set Site URL to `NEXT_PUBLIC_SITE_URL`; add `http://localhost:3000/auth/callback` to redirect URLs.
- **Email templates**: invite/reset templates should link to the app; the invite action uses `redirectTo: <SITE_URL>/auth/callback?next=/`.
- Disable "Confirm email" if you want invited users to land immediately via the invite link.

### 5. Optional demo data

```bash
psql "$DATABASE_URL" -f supabase/seed-demo.sql
```

Inserts one demo client, two leads, a project with an invoice and a calendar follow-up. Never applied automatically.

## Scheduled automations

Real-time hooks run inline (lead assigned, task assigned, project completed, payment recorded, ticket assignment). Time-based rules require scheduling the cron endpoint:

```bash
curl -s "https://your-app.example.com/api/cron/automation?secret=$CRON_SECRET"
```

**On Vercel**, `vercel.json` already registers the cron job (daily at 06:00 UTC). Vercel automatically sends `Authorization: Bearer $CRON_SECRET` when the `CRON_SECRET` env var is set — no `?secret=` param needed. On the **Pro** plan you can raise the frequency in `vercel.json` to `"*/15 * * * *"` for near-real-time reminders (Hobby plan is limited to daily).

It performs: stale-lead follow-up reminders (config `{"days":5}`), task deadline reminders (due within 24h), invoice overdue marking + accountant notifications. Toggles live in **Settings → Automations**.

## PDFs & CSV

- Invoice/proposal PDFs use print-optimized views (`window.print()` → "Save as PDF"); no paid PDF service required.
- CSV exports: Leads list, Reports (leads/revenue/expenses) via `/api/reports/export`.

## Integration notes (external credentials required, none claimed as working)

- **Email sending** — not integrated. No code claims a message was sent; invite/reset emails come from Supabase Auth. Wire a provider (Resend/SES) into the action layer later.
- **WhatsApp / Stripe / PayPal** — schema and payment-method enums exist; API integrations are intentionally not implemented.
- **Currency conversion** — transactions store original currency + amount + exchange rate; historical records are never silently rewritten.

## Security

- RLS on every table; private storage bucket with folder-scoped client policies.
- Service-role key only used server-side (admin client), never in browser bundles.
- All writes go through server actions with server-side permission checks; middleware refreshes sessions and gates routes.
- `.env.local` is gitignored; the publishable (anon) key is the only credential exposed to the client.

## Project structure

```
src/
  actions/        # server actions per module (auth, leads, clients, projects, tasks,
                  # finance, proposals, calendar, files, tickets, settings, portal)
  app/
    (app)/        # staff app shell (dashboard, leads, clients, projects, tasks,
                  # proposals, invoices, expenses, team, calendar, files, tickets, reports, settings)
    portal/       # client-role portal (own layout, error boundary)
    api/          # search, notifications, leads export, reports export, files download,
                  # cron/automation
  components/     # ui primitives, charts, layout, per-module components
  lib/            # auth, rbac, supabase clients, types, utils, dashboard, portal
supabase/
  migrations/     # applied by scripts-migrate.mjs
  seed-demo.sql   # optional demo data
```

## Scripts

- `npm run dev` — development server
- `npm run build` / `npm start` — production
- `npx tsc --noEmit` — typecheck
- `node scripts-migrate.mjs` — apply migrations (requires `DATABASE_URL`)
