# SAM AI VIDEO — administrator bootstrap

Admin roles are read from the PostgreSQL `app_users.role` column after the Supabase access token is verified. A browser-supplied role is never trusted.

## Provision the first administrator

1. Create and verify the administrator's account through the configured Supabase Auth project.
2. Confirm the exact verified email and auth subject in the trusted Supabase/PostgreSQL console.
3. Resolve the app user row using the verified auth subject.
4. Run the following statement only from a trusted database console, replacing the parameter with the verified account email:

```sql
UPDATE app_users
SET role = 'admin'
WHERE email = lower('verified-admin@example.com')
  AND status = 'active'
  AND auth_subject IS NOT NULL;
```

5. Confirm exactly one row was updated. If zero or more than one row is affected, stop and investigate.
6. Sign out and sign in again, then verify `GET /api/admin/overview` returns 200 for the administrator and 403 for an ordinary account.

Never add a public admin-registration route. Never store service-role keys in browser code. Record the operator and reason for each role change in the organization's change log.

## Admin endpoints

- `GET /api/admin/overview`: aggregate operational metrics.
- `POST /api/admin/credits/grant`: audited, idempotent credit grant. Requires `userId`, positive integer `amount`, and a unique `idempotencyKey`.

Credit grants are internal accounting adjustments, not payments or withdrawable cash. Do not advertise them as cash value.
