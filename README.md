# The Good Neighbor of Quinte West

A responsive, accessible static website for a community-driven food security hub in Quinte West, Ontario.

## Run locally

Open `index.html` directly, or serve the directory with:

```powershell
python -m http.server 8080
```

Then visit `http://localhost:8080`.
Use the local server when testing forms that save to Supabase; browsers may block those requests from a `file://` page.

## Web analytics

Each HTML page loads the Cloudflare Web Analytics beacon. The site uses DNS-only records, so configure Cloudflare Web Analytics for JavaScript snippet installation rather than automatic injection.

## Files

- `index.html` — semantic page structure
- `styles.css` — responsive visual system and accessibility states
- `script.js` — mobile navigation, smooth scrolling, reveal behavior, and volunteer form handling
- `donors.html`, `donors.css` — donor recognition page; its images are in `donors/`

The Battlefield Equipment Rentals logo in `donors/battlefield-equipment.png` is sourced from [Battlefield Equipment Rentals](https://www.battlefieldequipment.ca/locations/trenton) and remains their property.

To show a confirmed sponsor tier, add `data-tier="diamond"`, `data-tier="gold"`, `data-tier="silver"`, or `data-tier="bronze"` to the donor's `.donor-bubble`, and add a matching visible label such as `<span class="donor-tier">Gold tier</span>`. Include the decorative `.tier-jewels` markup shown on the existing bubbles. Its visible diamond count, the border, and the bubble size follow the tier. Leave the tier and label off for unassigned donors.

The recognition section displays `donors/sponsor-recognition-tiers.jpeg`.

To add a volunteer, add their name as an `<li>` in the `.volunteer-list` in `donors.html`.

## Volunteer application storage

Before enabling volunteer submissions, run `supabase/migrations/20261227010000_create_volunteer_applications.sql` in the project's Supabase SQL Editor. It creates `public.volunteer_applications`, allows anonymous inserts only, and schedules one-year record deletion with `pg_cron`. Expose this table through the Data API without granting public reads or changing the existing `orders` permissions.

The form saves an application only after explicit consent. Preparing the email does not send it.

## Public form rate limits

After both form tables exist, run `supabase/migrations/20261227020000_add_public_form_rate_limits.sql`. Database triggers limit anonymous inserts to 20 order requests per client IP per hour and 5 volunteer applications per client IP per hour. Only a peppered hash of the client IP is stored in a private schema; counters expire after the hour and a `pg_cron` job removes expired rows every 10 minutes. The migration reads the right-most address in Supabase's `x-forwarded-for` header and fails closed if it is missing or invalid.
