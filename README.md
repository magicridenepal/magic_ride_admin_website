# Magic Ride Admin

Operations console for the Magic Ride ride-hailing platform, built on the
[Magic Ride API](https://web-production-76894.up.railway.app/api/v1/docs) admin endpoints.

## Getting started

```bash
cp .env.example .env.local   # point API_BASE_URL at the backend
npm install
npm run dev                  # http://localhost:3000
```

Sign in with a staff account (`/api/v1/admin/auth/login`). Staff accounts are created by a
super admin from **System → Staff**.

## Features

| Area | Screen | API |
| --- | --- | --- |
| Overview | Dashboard: KPIs, revenue chart, latest rides, open SOS, KYC queue | `dashboard/summary`, `reports/revenue`, `rides`, `sos`, `drivers` |
| | Live map: online drivers, auto-refresh every 10s | `live/drivers` |
| | SOS alerts: live list + map, resolve with notes, sidebar badge | `sos`, `sos/{id}/resolve` |
| Operations | Rides: filter by status/date/phone; detail with map, timeline, fare breakdown, **adjust fare** | `rides`, `rides/{id}`, `rides/{id}/adjust-fare` |
| | Drivers & KYC: review queue, document previews (signed URLs), **approve / reject per document / suspend** | `drivers`, `drivers/{id}`, `drivers/{id}/kyc/*`, `media/{id}/url` |
| | Parcel, rental, food: confirm food orders, follow and cancel orders | `orders`, `orders/{id}/confirm`, `orders/{id}/cancel` |
| | Restaurants and menus; prices and open/closed on "Parcel, rental, food prices" | `restaurants`, `menu/{id}`, `services` |
| | Users: search, filter, **block (with reason) / unblock** | `users`, `users/{id}/block`, `users/{id}/unblock` |
| Business | Reports: date presets, revenue chart, ride report, **CSV export** | `reports/revenue`, `reports/rides` |
| | Pricing: bike/car rates, live fare calculator, version history | `pricing`, `pricing/{vehicle_type}` |
| | Service zones: draw polygons on the map or paste GeoJSON | `zones` |
| System | Settings: typed key/value editor + raw JSON mode | `settings` |
| | Third-party API usage | `usage/third-party` |
| | Audit logs: filter by entity/actor, before/after diff | `audit-logs` |
| | Staff: list, create with role + generated password | `staff` |
| | Account: profile, **TOTP 2FA setup** with QR code | `auth/me`, `auth/totp/*` |

## Architecture

- **Next.js 16 App Router** with Cache Components. Page shells are prerendered; data is fetched
  client-side with **TanStack Query** (polling for live screens).
- **Auth**: `app/api/auth/login` exchanges credentials with the backend and stores the access
  token in an **httpOnly cookie**. The token never reaches browser JavaScript.
- **API proxy**: `app/api/backend/[...path]` forwards `admin/*` calls to the backend and adds the
  bearer token. This is required because the backend sends no CORS headers. Only `admin/*` paths
  are forwarded. A 401 from upstream clears the cookie, and the client redirects to `/login`.
- **Route guard**: `proxy.ts` redirects signed-out visitors to `/login?next=…`.
- **Response mapping**: the OpenAPI spec does not type admin response bodies, so every screen
  reads fields through `lib/mappers.ts`, which accepts the common field-name variants. If the
  backend shape differs, fix the mapping there. Detail pages also have a "Raw API response" panel.
- **Money**: all amounts are integer **paisa**. They are shown as `Rs` and edited in rupees.
- **Role-aware navigation** (`components/layout/nav.ts`) hides sections a role can't use. The
  API still enforces permissions, and a 403 shows a friendly "no access" state.

```
app/
  login/                 sign-in page
  (console)/             authenticated screens (shared sidebar layout)
  api/auth/*             login / logout (cookie handling)
  api/backend/[...path]  authenticated proxy to the admin API
components/
  ui/                    design system: buttons, inputs, table, modal, badges, chart
  layout/                app shell, sidebar navigation
  map-view.tsx           Leaflet wrapper (markers, polygons, click-to-draw)
lib/
  api.ts                 fetch client, envelope + error handling, cursor pagination
  hooks.ts               useCursorList, useAdminMe, useDebounced, useClientValue
  mappers.ts             entity field mapping
  format.ts              money / date / number formatting
proxy.ts                 route guard
```
