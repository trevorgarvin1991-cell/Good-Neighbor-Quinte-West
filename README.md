# The Good Neighbor of Quinte West

A responsive, accessible static website for a community-driven food security hub in Quinte West, Ontario.

## Run locally

Open `index.html` directly, or serve the directory with:

```powershell
python -m http.server 8080
```

Then visit `http://localhost:8080`.
Use the local server when testing forms that save to Supabase; browsers may block those requests from a `file://` page.

## Files

- `index.html` — semantic page structure
- `styles.css` — responsive visual system and accessibility states
- `script.js` — mobile navigation, smooth scrolling, reveal behavior, and volunteer form handling

## Volunteer application storage

Before enabling volunteer submissions, run `supabase/migrations/20261227010000_create_volunteer_applications.sql` in the project's Supabase SQL Editor. It creates `public.volunteer_applications`, allows anonymous inserts only, and schedules one-year record deletion with `pg_cron`. Expose this table through the Data API without granting public reads or changing the existing `orders` permissions.

The form saves an application only after explicit consent. Preparing the email does not send it.
