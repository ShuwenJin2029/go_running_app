# GO Running App

Personal running app: shoe rotation, mileage tracking with Garmin sync, marathon
training plan execution, and (later) weight and nutrition. Web and mobile clients.

## Stack

| Part | Tech | Path |
| --- | --- | --- |
| Web | Next.js (App Router, Tailwind) | `apps/web` |
| Mobile | Expo (React Native, Expo Router) for iOS and Android | `apps/mobile` |
| Shared logic | TypeScript: domain types, shoe wear and rotation, weekly mileage | `packages/shared` |
| Backend | Supabase (Postgres, Auth, Storage) with row level security | `supabase/` |

Distances are stored in meters and durations in seconds; convert only for display
(`metersTo`, `formatPace` in `@go/shared`).

## Getting started

```bash
pnpm install
pnpm test          # shared logic tests
pnpm typecheck

# Local database (needs Docker and the Supabase CLI)
npx supabase init   # once; keeps the existing migrations
npx supabase start  # prints the local URL and anon key
cp apps/web/.env.example apps/web/.env.local       # fill in the anon key
cp apps/mobile/.env.example apps/mobile/.env.local

pnpm dev:web        # http://localhost:3000
pnpm dev:mobile     # Expo dev server, open in Expo Go
```

## Importing your data

Sign in on the web app and open **Import data** (`/import`):

- **Garmin activities CSV:** Garmin Connect (web) → Activities → All Activities → Export CSV.
  Rows are de-duplicated on the local start time, so re-importing or overlapping
  exports is safe.
- **Shoes CSV:** Garmin has no gear export, so fill in the template linked on the
  page (brand, model, nickname, roles, current distance, retire distance).
- **Training plan:** download the Plan tab of the Sydney Marathon sheet as CSV.
  Dates come from Race Date minus Days Out; re-importing replaces the plan.
- **Garmin sync:** set `GARMIN_PERSONAL_API_KEY` (Garmin Connect → Settings →
  Personal API Token) and `GARMIN_OWNER_USER_ID` (your Supabase user id) in
  `apps/web/.env.local`, then click **Sync now**. It pulls from your latest saved
  activity onward and overwrites CSV rows with the API's exact data, keeping any
  shoe you assigned.

## Data model (`supabase/migrations`)

- `profiles`: one per user, preferred unit (mi/km) and time zone.
- `shoes`: brand, model, roles (daily, easy, long, tempo, race, trail), starting
  distance (miles already on the shoe), retire distance, optional Garmin gear id.
- `activities`: runs from manual entry, Garmin export or Garmin API, deduplicated
  on `(user_id, source, external_id)`, each optionally linked to a shoe.
- `training_plans` and `planned_workouts`: the marathon plan, with each workout
  optionally matched to the activity that completed it.
- `shoe_mileage` view: total distance, run count and last use per shoe.

## Roadmap

1. Foundation: monorepo, schema, shared logic.
2. Get data in: Garmin activity export and shoe log import, then the Garmin
   Personal API key for automatic pulls.
3. Shoes and mileage MVP (web: `/`, `/shoes`, `/runs`; mobile: Today and Shoes tabs):
   shoe dashboard with rotation and retirement alerts,
   weekly mileage against the Sydney Marathon 2027 plan.
4. Public launch prep: website, privacy policy, Garmin Connect Developer Program
   (Starter) application.
