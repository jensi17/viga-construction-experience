# Contact backend — setup, testing, deployment

Flow: form → `POST /api/contact` → validate → rate-limit → save to MongoDB Atlas → email via Resend → JSON response.
There is **no endpoint that reads inquiries**. Read them in Atlas (Browse Collections → `viga.inquiries`).

## Environment variables
| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | Atlas connection string |
| `RESEND_API_KEY` | yes | Resend API key |
| `CONTACT_FROM_EMAIL` | yes | Address on a Resend-**verified** domain. Not assumed or defaulted. |
| `MONGODB_DB_NAME` | no | default `viga` |
| `CONTACT_EMAIL` | no | default `jrghori17@gmail.com` |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SECONDS` | no | default 5 per 600 s per visitor |
| `RATE_LIMIT_SALT` | no | random string for the IP hash |

Missing config never leaks to visitors: they get a generic error and the exact missing variable is logged server-side only.

## MongoDB Atlas
1. atlas.com → create a free **M0** cluster.
2. **Database Access** → Add user → password auth → role *Specific privileges* → `readWrite` on database `viga` only.
3. **Network Access** → add the IPs that need access. Vercel serverless functions have no fixed IP on the free tiers, so the practical options are:
   - Temporary testing: `0.0.0.0/0`, then remove it afterwards.
   - Production: Vercel's Atlas integration / Vercel Secure Compute (static IPs, paid), or accept `0.0.0.0/0` **only** with a strong unique DB password and a least-privilege user (the user above can touch one database and nothing else).
4. **Connect → Drivers** → copy the `mongodb+srv://…` string, put your user/password in (URL-encode special characters), and use it as `MONGODB_URI`.
Indexes (unique `submissionId`, `createdAt`, rate-limit TTL) are created automatically on first request.

## Resend
1. resend.com → **Domains** → add and verify a domain you own (DNS records: SPF + DKIM).
2. **API Keys** → create a key with *Sending access*.
3. Set `CONTACT_FROM_EMAIL="VIGA <contact@your-domain.com>"`.
Until a domain is verified, Resend only lets you send from `onboarding@resend.dev` to the email address of your own Resend account.

## Local testing
```bash
cp .env.example .env.local   # fill in values
npm run dev
curl -X POST localhost:3000/api/contact -H 'content-type: application/json' \
  -d '{"submissionId":"3f1c2a7e-9b1d-4c58-8a52-6f3b0d9e1a11","name":"Test","email":"test@example.com","projectType":"Concrete","message":"Testing the inquiry endpoint."}'
```
Responses: `201` saved + emailed · `200` duplicate of an already-completed submission · `202` saved but the email failed · `400` invalid · `429` rate limited · `500` storage/server error.

## Vercel
1. Push the repo to GitHub, **Add New → Project** on vercel.com, import it (framework: Next.js, defaults).
2. Add the variables above (Production + Preview) *before* deploying.
3. Deploy, open the live site, submit the form, confirm: the record appears in Atlas, the email arrives (reply-to = visitor), and the Gmail links still open.
4. If you get a 500, check Vercel → Logs (`[contact] storage failed`) and Atlas Network Access.
