# Shopify App Store listing copy — SearchScope (December 2026 submission)

Copy verified against form limits and current app behavior (two plans: Free /
Growth $9, no trial — billed on approval, cancel anytime; read-only scopes; no
synonym write-back — keyword fixes are suggestions, not one-click sync).

## App name (30 max — 11 used)

SearchScope

## Primary category

Store management → Analytics
(Secondary, subject to review: Search and filtering)

## Languages

English

## Introduction (100 max — 93 used)

See which store searches fail and what they cost you. Get ranked product gaps with fix ideas.

## App details (500 max — 497 used)

Shoppers leave when search returns nothing. SearchScope tracks searches on your storefront, finds the ones that failed, and explains why: the product is missing, the right product exists but does not match the words shoppers use, or results appeared but drew no interest. Each gap is ranked by estimated revenue based on your own order history. Keyword gaps include fix suggestions matched to your catalog, and a weekly email digest summarizes new gaps so you stay informed without opening the app.

## Features (80 max each)

1. Automatic storefront search tracking, installs with the app with no code changes
2. Classifies every failed search: missing product, wrong match, or low interest
3. Ranks each gap by estimated monthly revenue from your own order history
4. Keyword fix suggestions matched to existing products in your catalog
5. Weekly email digest of new gaps and search performance

## Demo store URL

Leave blank for this submission. (Do not link a password-protected dev store —
guideline violation. Build a public demo store later if conversion matters.)

## Pricing (Shopify App Pricing — configured in the dashboard, not in code)

The app uses **Shopify App Pricing**: plans are defined in the dev dashboard,
Shopify hosts the plan selection page and owns the charge. The app never calls
appSubscriptionCreate, and no price is stored in env or source — change the
amount in the dashboard and it takes effect immediately, with no deploy.

Set each plan's **Welcome link** to `/billing/callback` so the app reconciles
plan state as soon as a merchant approves.

Amounts below are the launch intent; the dashboard is the source of truth.

| | Free | Growth |
|---|---|---|
| Monthly | $0 | $9 |
| Trial | — | — |
| Gaps visible | Top 5 | All |
| Revenue estimate per gap | — | ✓ |
| Weekly digest email | — | ✓ |
| Keyword fix suggestions | — | ✓ |
| Priority email support | — | ✓ |

## App icon

1200×1200 PNG required — upload in the dashboard before submitting (the form
flags it as missing). Concept: magnifying glass with a missing/void center,
brand green #008060, flat, readable at 32×32.

## Support

- Email: support@scrollora.online
- In-app support link in the NavMenu

## DO NOT reuse from the old Search Failure Miner listing (review violations)

- "$500+ gap or Growth is free" guarantee — unverifiable claim
- "60-second time-to-first-insight", "5 minutes" — statistics
- "India-first synonym coverage … 300+ terms" — count claim + feature removed
- "One-click synonym sync to Search & Discovery" — write scope removed
- "Results-No-Click analytics" — section removed from the app
- $15 Growth price / Pro $49 plan — current app has Free + $9 Growth only
