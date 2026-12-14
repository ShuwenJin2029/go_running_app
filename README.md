# PJ's Running App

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
(`metersTo`, `formatPace` in `@pj/shared`).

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

1. Foundation (this commit): monorepo, schema, shared logic.
2. Get data in: Garmin activity export and shoe log import, then the Garmin
   Personal API key for automatic pulls.
3. Shoes and mileage MVP: shoe dashboard with rotation and retirement alerts,
   weekly mileage against the Sydney Marathon 2027 plan.
4. Public launch prep: website, privacy policy, Garmin Connect Developer Program
   (Starter) application.
