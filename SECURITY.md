# Security Policy

Thanks for helping keep loc-tracker users safe.

## Reporting a vulnerability

Email **security@loc-tracker.app** with:
- A description of the issue
- Steps to reproduce
- The impact you believe it has
- Any proof-of-concept code (as a tarball attachment or a private gist link)

We will:
- Acknowledge receipt within 2 business days
- Triage and respond with an initial assessment within 7 business days
- Keep you updated at least weekly until resolution
- Credit you in our hall of fame once the fix is shipped, if you want

## Scope

In scope:
- The web app at any `*.loc-tracker.app` domain
- The mobile apps on iOS and Android
- The Supabase project's exposed interfaces
- Any dependency with a transitive path to user data

Out of scope:
- DDoS, rate-limit-only, or social-engineering reports
- Self-XSS
- Issues in third-party services we use but do not control (Twilio, Supabase, Mapbox, etc.) — please report those to the vendor directly
- Issues on test or staging environments unless you discovered them while testing prod and backed off

## Safe-harbor

We will not pursue legal action against researchers who:
- Make a good-faith effort to avoid privacy violations, destruction of data, and interruption of our service
- Report promptly
- Give us a reasonable window to fix before public disclosure (90 days default; negotiable)

## Hard-coded limits

Even while testing, do not:
- Access another user's live location without their express consent
- Attempt to persist access via a compromise
- Exfiltrate user data beyond the minimum needed to prove the issue

Refer to [`docs/SECURITY.md`](docs/SECURITY.md) for the technical threat model.
