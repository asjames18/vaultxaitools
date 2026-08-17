# Production Deployment and Catalog Readiness

## Purpose

This guide defines the release path for the **Melanated In Tech** application. A successful local build is necessary but not sufficient for a production release. The production origin must serve the intended code, connect to the intended Supabase project, and expose a non-empty public tool catalogue.

> The authoritative production origin must be chosen once and used consistently in Vercel, GitHub Actions, `NEXT_PUBLIC_SITE_URL`, metadata, sitemap configuration, and `PRODUCTION_URL`.

## Deployment options

| Approach | How it works | Tradeoffs | Setup complexity |
|---|---|---|---|
| **Vercel deploy hook** | The GitHub Actions deployment job posts to a Vercel deploy hook after CI succeeds, then waits for readiness. | Simple and explicit; a deploy hook must be created and stored as a GitHub secret. | Low |
| **Vercel Git integration with CLI credentials** | Vercel is connected to the repository and the workflow deploys with a Vercel token, organization ID, and project ID. | More direct control from CI; requires three managed GitHub secrets. | Medium |

The current workflow supports either approach. Select one rather than configuring competing deployment paths.

## Required configuration

| Location | Required setting | Purpose |
|---|---|---|
| Vercel production environment | `NEXT_PUBLIC_SUPABASE_URL` | Public Supabase endpoint used by catalogue reads. |
| Vercel production environment | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase key used with row-level security. |
| Vercel production environment | `SUPABASE_SERVICE_ROLE_KEY` | Server-only Supabase access for administration and selected API routes. |
| Vercel production environment | `ADMIN_EMAILS` | Comma-separated list of authorized administrator email addresses. |
| Vercel production environment | `NEXT_PUBLIC_SITE_URL` | Canonical HTTPS origin used by checkout and public metadata. |
| Vercel production environment | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Required for payment and webhook routes. |
| Vercel production environment | `RESEND_API_KEY` | Required for contact, newsletter, and delivery email routes. |
| GitHub Actions secrets | `PRODUCTION_URL` | Canonical public origin checked after deployment. |
| GitHub Actions secrets | `VERCEL_DEPLOY_HOOK` **or** `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Allows CI to initiate the intended production deployment. |

Never place service-role credentials, Stripe secrets, Resend keys, or GitHub deployment credentials in committed files, browser-exposed variables, or client-side components.

## Pre-deployment procedure

First, configure the Vercel project to build from the `main` branch of this repository. Add all Vercel runtime variables, using the production domain for `NEXT_PUBLIC_SITE_URL`. Next, apply the project’s Supabase migrations and seed or verify the `tools` table. The Supabase public role must be able to read the tool records needed by the directory.

Before enabling the production workflow, set `PRODUCTION_URL` in GitHub Actions to the exact canonical origin. That value should resolve over HTTPS without a sign-in flow or an alternate project. Then choose either the deploy-hook or Vercel-token deployment option and add its secrets to GitHub Actions.

## Readiness contract

The public endpoint `GET /api/health` returns a compact, non-secret response. It returns HTTP 200 only when the public Supabase configuration is present, the catalogue query succeeds, and the catalogue contains at least one tool. It returns HTTP 503 when configuration, database access, or catalogue readiness is unavailable.

```json
{
  "status": "healthy",
  "checks": {
    "configuration": { "status": "healthy" },
    "database": { "status": "healthy" },
    "catalog": { "status": "healthy", "toolCount": 42 }
  }
}
```

The post-deployment workflow retries the health endpoint for up to three minutes. It succeeds only when the endpoint is healthy and reports a positive `toolCount`.

## Release validation

| Check | Expected result |
|---|---|
| `npm run ci` | Lint, type check, tests, production build, and structural smoke test pass. |
| `npm run verify:production-health` with `PRODUCTION_URL` | The production health endpoint returns healthy with `toolCount > 0`. |
| `GET /` | Current Melanated In Tech home page renders. |
| `GET /AITools` | Tool directory resolves successfully and displays catalogue entries. |
| `GET /api/health` | Returns HTTP 200 with no internal error details. |

## Rollback procedure

If post-deployment readiness fails, do not treat the deployment as successful. First identify whether the failure is the Vercel target, a missing runtime variable, an unapplied migration, row-level security, or an empty catalogue. Restore the last known-good Vercel deployment if visitor-facing availability is affected. Then correct the underlying configuration or data issue and rerun the health verification before promoting a new release.
