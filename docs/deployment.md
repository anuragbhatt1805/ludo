# Deployment

## 1. Environments

| Environment | App | Database | Purpose |
|---|---|---|---|
| Local | `next dev` | Supabase CLI (needs Docker) | Development |
| Preview | Vercel preview | Staging project | Review and tests |
| Production | Vercel production | Production project | Live |

## 2. Prerequisites
Node.js (current LTS), Docker, Supabase CLI, GitHub, Vercel, Supabase, Google Cloud project, CAPTCHA keys.

## 3. Environment Variables

| Name | Scope |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Public |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Public |
| NEXT_PUBLIC_CAPTCHA_SITE_KEY | Public |
| SUPABASE_SECRET_KEY | Server only |
| TICK_SECRET | Server only, and in Supabase Vault |

The Google client secret and CAPTCHA secret are set in Supabase Auth settings.

## 4. Local Setup

```bash
npm install
npx supabase init          # first time only
npx supabase start
cp .env.example .env.local
npx supabase db reset      # applies migrations
npm run dev
```

## 5. Supabase (staging, then production)
1. Create the project in a region near your players.
2. Enable anonymous sign-ins, manual identity linking and CAPTCHA.
3. Add Google as a provider, with the Supabase callback URL in Google Cloud.
4. Set the site URL and allowed redirect URLs.
5. Apply migrations:

```bash
npx supabase link --project-ref <ref>
npx supabase db push
```

6. Enable `pg_cron` and `pg_net`, then store the secret and schedule the tick:

```sql
select vault.create_secret('<tick-secret>', 'tick_secret');

select cron.schedule('game-tick', '5 seconds', $$
  select net.http_post(
    url := 'https://<app-domain>/api/internal/tick',
    headers := jsonb_build_object('x-tick-secret',
      (select decrypted_secret from vault.decrypted_secrets
       where name = 'tick_secret'))
  )
$$);
```

7. Schedule the cleanup jobs from `implementation.md`, section 11.

## 6. Vercel
1. Import the repository.
2. Add variables separately for preview and production.
3. Keep Fluid compute on; set the function region next to the database.
4. In the stream route: `export const maxDuration = 300`.
5. Add the domain and update the Supabase and Google URLs.

Preview deployments can be protected, which would block the staging tick. Configure a protection bypass or use a stable staging domain.

## 7. CI/CD
Pull request: `npm ci`, lint, type check, unit and integration tests, build, preview, end-to-end tests.
Merge to main: `supabase db push` to production, then deploy. Make sure Vercel's automatic deploy does not run ahead of the migration.

Migrations must work with both the old and new app (add first, remove in a later release).

## 8. Release Checklist
- [ ] Tests and security checklist pass
- [ ] Latest patched 16.5.x
- [ ] Production variables set
- [ ] Tick and cleanup jobs running
- [ ] Google and guest sign-in checked
- [ ] One full game played in production

## 9. Monitoring

| Watch | Where |
|---|---|
| Errors and function usage | Vercel logs and usage |
| Database size and connections | Supabase reports |
| Job failures | `cron.job_run_details` |
| Tick health | Age of `system_heartbeat` (alert over 30 s) |

## 10. Rollback and Recovery
- App: Vercel instant rollback.
- Database: add a corrective migration.
- Take regular `supabase db dump` backups; check what your plan includes. Restoring a backup can bring back deleted room data until the next cleanup.

## 11. Troubleshooting

| Symptom | Check |
|---|---|
| Turns never expire | Cron job, URL, secret, deployment protection |
| Stream stops at 5 minutes | Expected; check client reconnect |
| Google redirect fails | Redirect URLs |
| Guest sign-in fails | Anonymous setting, CAPTCHA keys |

## 12. Plans
Free tiers suit development. Vercel Hobby is for non-commercial use, and free Supabase projects can pause when inactive. The 5-second tick also adds function calls all day, so check usage limits before launch.
