# Security

## 1. What We Protect
Game fairness, player accounts, room privacy, service availability and server secrets.

## 2. Trust Boundaries
The browser is untrusted. It sends intentions (roll, move); the server decides what happens.

## 3. Threats and Controls

| ID | Threat | Control |
|---|---|---|
| S1 | Faked die value | Server uses `crypto.randomInt(1, 7)` |
| S2 | Illegal move | Rule engine checks every move |
| S3 | Acting as another player | Session, membership, seat token and turn checks |
| S4 | Replayed or double requests | Action ID and version check |
| S5 | Guessing invite codes | 8 random characters without look-alikes, rate limits |
| S6 | Guest spam | CAPTCHA and rate limits |
| S7 | Reading or editing data directly | Row Level Security |
| S8 | Too many streams | One stream per seat; new one closes the old |
| S9 | Script injection by display name | Length and character rules, no raw HTML |
| S10 | Cross-site requests | SameSite cookies and Origin check |
| S11 | Calling the tick endpoint | Secret header, constant-time comparison |
| S12 | Large or malformed input | zod validation, 4 KB body limit |
| S13 | Stalling a game | 30-second timer and 5-miss removal |

## 4. Authentication and Sessions
- Verify the user on the server with Supabase `getUser()` or `getClaims()`; never trust an unverified session object.
- Anonymous users have the `authenticated` role, so always check room membership as well.
- Seat tokens are random, stored hashed, sent only in a header and rotated on rejoin.

## 5. Database Access

```sql
alter table profiles enable row level security;
alter table rooms enable row level security;
alter table room_players enable row level security;
alter table game_states enable row level security;
alter table game_events enable row level security;
alter table processed_actions enable row level security;
alter table match_history enable row level security;
alter table system_heartbeat enable row level security;

create policy own_profile on profiles for select
  using (auth.uid() = user_id);
create policy own_history on match_history for select
  using (auth.uid() = user_id);

revoke execute on function commit_game from public, anon, authenticated;
grant execute on function commit_game to service_role;
```

Game tables have no client policies, so browsers cannot read or write them. The server reads and writes with the secret key, which bypasses RLS, so every route must check membership itself.

## 6. Rate Limits (Proposed)

| Action | Limit |
|---|---|
| Create room | 5 per 10 minutes per user |
| Join attempts | 10 per minute per IP |
| Game actions | 5 per second per seat |
| Stream connects | 20 per minute per user |

Use Vercel Firewall rules or a counter in Postgres. Server memory is not reliable for this.

## 7. Secrets
- `SUPABASE_SECRET_KEY` and `TICK_SECRET` are server-only, never prefixed `NEXT_PUBLIC_`.
- Separate values for preview and production; rotate after any suspected leak.
- Never log secrets, tokens or cookies.

## 8. Headers
Content-Security-Policy (allow Supabase, Google and the CAPTCHA provider), Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy, and `frame-ancestors 'none'`.

## 9. Privacy and Retention
- Store only display name, account ID, email (held by Supabase Auth) and match results.
- Room data is deleted after 1 month. Accounts and history are kept.
- Provide a privacy notice and account deletion on request.

## 10. Maintenance
- Stay on the latest patched 16.5.x. A Next.js security release is due on 15 December 2026.
- Run `npm audit` and secret scanning in CI.

## 11. Incident Steps
1. Disable room creation with a feature flag.
2. Roll back the deployment if it caused the issue.
3. Rotate affected keys.
4. Review logs, fix, and record what happened.

## 12. Pre-launch Checklist
- [ ] RLS enabled on all tables
- [ ] No secret in the client bundle
- [ ] Function permissions revoked
- [ ] CAPTCHA and rate limits active
- [ ] Security tests in `test.md` pass
