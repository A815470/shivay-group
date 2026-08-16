# Shivay Group of Companies — Property + Construction Platform

A full-stack property listing and construction services platform, built with Node.js, Express, MongoDB, and server-rendered EJS views. Covers property browsing with map search, a construction services catalogue, lead capture (enquiries), and Stripe-based token/advance payments for property bookings.

## Architecture

This project reuses a proven MVC architecture (models / controllers / routes / views), originally developed and battle-tested on a separate tour-booking project:

```
models/       → Mongoose schemas (Property, ConstructionService, Enquiry, Booking, User)
controllers/  → business logic per resource
routes/       → maps URLs to controllers
views/        → EJS templates (server-rendered pages)
public/       → CSS, JS, uploaded property images
utils/        → AppError, catchAsync, apiFeatures
dev-data/     → seed data + import script
tests/        → Jest + Supertest, in-memory MongoDB
```

## What's reused vs. what's new

**Reused directly** (proven patterns, carried over largely unchanged):
- `AppError` / `catchAsync` / global error handler architecture
- The `handlerFactory.js` generic CRUD pattern (`getAll`, `getOne`, `createOne`, `updateOne`, `deleteOne`)
- JWT auth (`protect`, `restrictTo`, `isLoggedIn`)
- `APIFeatures` (filtering, sorting, field limiting, pagination)
- Security middleware stack (helmet, rate limiting, mongo-sanitize, xss-clean, hpp)
- Multer + Sharp image upload/resize pattern
- Jest + Supertest + `mongodb-memory-server` testing setup
- GitHub Actions CI workflow

**Two bugs from the earlier project were fixed proactively here, from the very first commit**, instead of being discovered later:
1. **The `NODE_ENV` fallback gap** — the global error handler now uses a plain `else` rather than `else if (NODE_ENV === 'production')` with no default, so any environment (including `test`, which Jest sets automatically) gets a real response instead of the request hanging silently.
2. **The `{...err}` spread dropping `name`** — Mongoose puts `name` on the error prototype (e.g. `ValidationError`), which object spread silently drops. `error.name = err.name` is restored explicitly before the `error.name === '...'` checks run, so validation/cast errors correctly map to `400`/`404` instead of falling through as a generic `500`.

Both have regression tests in `tests/errorHandler.test.js` that don't need a database — they test the error handler function directly.

**Genuinely new for this project** (not a copy-paste):
- Property model with GeoJSON location for Google Maps + geospatial queries (`$geoWithin`, distance search)
- A single-property "booking" concept instead of Natours' per-date capacity — a property can only be actively booked by one interested party at a time, tracked via `Property.status`
- Stripe checkout for a **token/advance amount**, not the full price — a different payment shape than a straightforward tour booking
- Idempotent webhook via a unique index on `Booking.stripeSessionId` (same idempotency *principle* as the earlier project's `ProcessedStripeEvent` collection, applied more simply here by reusing an existing field instead of a separate tracking collection)
- Nested enquiry routes (`/properties/:id/enquiries`, `/construction-services/:id/enquiries`) feeding into one shared `Enquiry` model with a `type` discriminator
- Admin bootstrap on first run — creates the first admin account automatically from `config.env` credentials if none exists, so there's no manual seed step just to log in
- EJS templating (vs. Pug) — server-rendered, no separate build step
- A construction-industry-specific visual identity: slab-serif display type, terracotta/charcoal/gold palette, and an architectural corner-mark motif, rather than reusing the earlier project's look

## Marketplace model: sellers, buyers, and the platform as intermediary

This isn't a simple listing site — it's a broker model, and that shapes several design decisions:

**Sellers submit, admin moderates.** Anyone can list a property via `/sell-property` (public, no login) — `POST /api/v1/properties/submit`. It goes live as `approvalStatus: 'pending'`, invisible to buyers, until an admin reviews and approves it (`PATCH /api/v1/properties/:id/approve`). Properties an admin creates directly are auto-approved, since the admin *is* the moderator in that case.

**Owner contact is hidden by default, everywhere.** `Property.owner.{name,phone,email}` are marked `select: false` in the schema — the exact same pattern already used for `User.password`. This means *any* query anywhere in the codebase — the public API, the EJS page controllers, a future feature someone adds later — returns properties with the owner fields silently absent, unless a query explicitly opts in with `.select('+owner.name +owner.phone +owner.email')`. Only two admin-only routes do that: `GET /api/v1/properties/manage` (list, with owner details) and `GET /api/v1/properties/:id/owner` (single property, with owner details). This was a deliberate choice over remembering to strip the field in every controller — putting the rule on the schema means it's structurally impossible to leak by accident in a new route.

**Buyers never transact directly with sellers.** The "Enquire About This Property" form on a property page sends a lead to the admin (`Enquiry` model), not to the owner — the admin holds both the buyer's and the seller's contact info and manually connects a serious match. The Stripe token payment goes to the platform's own Stripe account, not the seller's, which naturally enforces "buyer pays the platform" rather than "buyer pays the owner directly."

**Commission is calculated and stored at booking time.** `Property.commissionPercentage` (settable per listing, defaults to 2%) combined with `Property.price` produces `Booking.commissionAmount`, calculated once when the booking is created and stored as a snapshot — not recalculated later, since the property's price or commission rate could change after the fact and the commission figure should reflect what applied to that specific deal.

## Running locally

```bash
npm install
cp config.env.example config.env   # then fill in real values
npm run dev
```

Required in `config.env`:
- `DATABASE` — MongoDB connection string
- `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_COOKIE_EXPIRES_IN`
- `STRIPE_SECRET_KEY`, `STRIPE_PUBLIC_KEY`, `STRIPE_WEBHOOK_SECRET` — from https://dashboard.stripe.com/test/apikeys
- `GOOGLE_MAPS_API_KEY` — from Google Cloud Console (enable "Maps JavaScript API"); pages render without a map (with a graceful placeholder) if this is left blank
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` — used once, to bootstrap the first admin account on first run

## Seeding sample data

```bash
node dev-data/import-dev-data.js --import
```
Loads 8 sample Indian property listings (plots, houses, shops, farmhouses, commercial) and all 17 construction services. Use `--delete` to clear them.

Property images referenced in the seed data (`property-plot-indore.jpg`, etc.) are placeholder filenames — actual files aren't included, so the frontend falls back to a stock Unsplash image via `onerror` until real photos are uploaded through the admin property-creation flow.

## Testing

```bash
npm test
```

Runs against an in-memory MongoDB (`mongodb-memory-server`), so it never touches a real database. Covers admin auth, property CRUD + access control, enquiry creation (including the nested-route pattern), and both error-handler regression tests.

## Stripe webhook (local testing)

Same as any Stripe integration — Stripe can't reach `localhost` directly, so use the Stripe CLI:
```bash
stripe listen --forward-to localhost:3000/webhook-checkout
```
Copy the `whsec_...` secret it prints into `STRIPE_WEBHOOK_SECRET` in `config.env`, then restart the server.

## What I'd add next

- Real geocoding on property creation (currently coordinates are entered manually — a Google Geocoding API call on save would let admins just type an address)
- Automatic refund + email if a webhook rejects a booking after payment (e.g. property got booked by someone else in the payment window)
- Admin dashboard UI for managing properties/services/enquiries (currently API-only, driven via Postman/curl)
- Image gallery reordering and per-image captions
- SMS/WhatsApp notification to the admin on new enquiries, not just a DB record
