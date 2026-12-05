# Setup and deployment

This is the first MVP increment. You need a GitHub account, a Supabase project owned by the school/club, and access to the official school inbox. No hosted project was configured by Codex.

## Local project

Use Node 24.3+ (Node 24 LTS) and npm. Open this repository, run `npm install`, copy `.env.example` to `.env`, and set:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Both are public client values from Project Settings → API. A legacy anon key also works. Never put a service_role/secret key, database password, SMTP credential or access token in any EXPO_PUBLIC variable. `.env` is ignored by Git. If variables are absent, the app shows setup guidance rather than fabricated club data. Restart Metro after changing them.

## Supabase schema and Auth

1. Create a fresh Supabase project. Save database credentials in a password manager, not this repository. Apply migrations only after checking existing project data; the identity trigger rejects non-school accounts. For a fresh project run the SQL migrations in `supabase/migrations/` in filename order in SQL Editor, or use the CLI below. Do not reset an existing remote database.
2. In Authentication settings, enable email/password signup and **Confirm email**. Disable anonymous sign-ins, phone signup, public OAuth providers and unused auth providers. Set minimum password length to **8** and Password requirements to **Letters and digits** (at least one ASCII letter and one digit). The app accepts 8–128 characters. This supersedes the earlier 12-character setup guidance. Changing `supabase/config.toml` does not update an already-created hosted project: save these settings in the Supabase Dashboard. Configure OTP length 6, expiry 600 seconds, and email resend interval at least 60 seconds. Configure Auth rate limits and CAPTCHA for production abuse protection as appropriate to school policy.
3. Configure custom SMTP and test delivery to `foonyewsa.edu.my`. Supabase's default mail service may restrict recipients and volume and is unsuitable for club rollout. Confirm with the school that student mailboxes can receive verification messages.
4. In **Confirm signup** include `Your MicroHub verification code is {{ .Token }}`. In **Reset password** include `Your MicroHub recovery code is {{ .Token }}` for both native and web. After deploying the updated client, you can also link to its HTTPS `/recover/` page with `#type=recovery&token_hash={{ .TokenHash }}`. Include the deployment's base path, if any. Put the hash in the fragment so it is not sent to the static hosting server. Use one delivery method per attempt because the code and link are single use.
5. Set Site URL to the school's chosen HTTPS support/landing page for production. Local config uses `http://localhost:8081`. `microhub://auth/callback` is a reserved redirect URL for a future development-build callback, **not** an implemented link handler. Do not switch templates to links until a callback route and PKCE tests exist. If future Expo Go deep-link testing is added, allow its exact current `exp://<tunnel>/--/auth/callback` URL and remove it afterward; avoid broad production wildcards.
6. The migration's auth.users trigger accepts valid addresses at exactly `@foonyewsa.edu.my` on the trusted backend and prevents email identity changes. Test one valid and one invalid direct Auth request in staging. All new accounts require email confirmation and the existing membership approval or invite. The app keeps the student ID for `sa` followed by six digits and leaves it blank for other school addresses.
7. Sign up the intended Super Admin in the app, verify the emailed code, and save their name/class. Run `supabase/bootstrap-super-admin.sql` manually in SQL Editor after replacing the single email placeholder. It requires verified ownership, permits only the first bootstrap, and writes an audit event. Refresh the app. Never elevate roles from client metadata or a public bootstrap endpoint.
8. Test another verified student's application and administrator approval. Only active members can read the club roster/configuration. Admin cannot assign technical roles; Super Admin uses the checked RPC below until the management UI is completed.

Trusted SQL Editor examples for an already-authorized operator: to configure the club, use the app's user JWT to call `update_club(p_name,p_description)` through Supabase RPC; to manage role/status call `admin_set_account(p_user_id,p_role,p_status)`. These RPCs require authenticated Super Admin context: raw SQL Editor sessions have no auth.uid and will correctly fail. For emergency recovery use a reviewed project-owner transaction with an audit entry; never remove authorization checks to make SQL Editor calls work.

## CLI deployment (optional alternative to SQL Editor)

Use the official Supabase CLI via `npx supabase` or install the supported binary. Log in with your own account; the project ref is a public identifier. CLI prompts may request your database password—never paste it into tracked files.

```sh
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase migration list --linked
npx supabase db push --dry-run
npx supabase db push
npx supabase functions deploy review-membership
```

The Edge handler verifies the bearer token using Auth and forwards it to the checked RPC. `verify_jwt = false` in config disables only the legacy gateway JWT check; it does not allow unauthenticated requests. No service role is required. Native clients can invoke it; this initial optional endpoint does not enable browser CORS. The shipped membership UI calls the same database RPC directly, so Edge deployment is not required for that UI. Typecheck the Edge handler with `deno check --no-config --node-modules-dir=none supabase/functions/review-membership/index.ts` (Deno 2).

Storage bucket creation is in migration 002: private, 10 MiB limit and allowed MIME types. No object policies are opened yet. Upload UI, file associations, content validation and signed URL authorization ship together in the assignment increment. Attendance migrations 202611240001 and 202611240002 use the existing Supabase connection and require no new Edge Function or API key. Run the linked database migration dry run from the verified release checkout before applying pending migrations. Attendance publishes only the scoped revision signal where Realtime is enabled. Foreground polling also refreshes the roster.

## Local Supabase and schema changes

For a full local stack, install Docker and run `npx supabase start`, then `npx supabase db reset` **only locally**. Local HTTP Supabase URLs are deliberately rejected by the mobile production-oriented env validator; use a trusted HTTPS development proxy for physical-device access or a separate hosted staging project. The portable PostgreSQL tests (`npm run test:db`) need neither Docker nor project credentials.

Add a new timestamped migration for every schema/policy change; never edit a deployed migration. Regenerate client types with `npx supabase gen types typescript --linked` when implementing the full data service layer. This foundation uses explicit response types; generated schema types are a next-increment improvement. Run `npm run check`, deploy to staging, then run the manual acceptance steps in EXPO_TESTING.md.

## Before real student data

Agree school authorization, privacy contact, minimal profile fields, retention schedule and incident owner. Configure SMTP, Auth rate limits, project backups and monitoring. V2 privacy requests start in Settings and are processed through the school's documented procedure. See [V2 operations](V2_OPERATIONS.md) for the isolated restore drill and the hosted restore process. Account suspension blocks protected database access immediately; Supabase access JWTs may remain cryptographically valid until expiry, but cannot bypass the live database status check. Sign-out revokes refresh sessions; native persisted tokens are cleared locally.

### Profile photos

The profile editor uses migration `202611220001_profile_avatars.sql` and the `profile-avatar` Edge Function. In an authenticated release checkout, check the intended project and pending migration list before applying migrations. Deploy the function to the same project with `supabase functions deploy profile-avatar --project-ref <project-ref> --use-api`. The verified user's token is checked by the handler. Students' photos are private and existing accounts start with initials.

### 学会后台上线

在已登录 Supabase 的 MicroHub Codespace 终端执行下面这段。它从最新发布分支创建独立的工作目录，预览正式项目待执行的迁移。若 CLI 提示尚未登录，在自己的 Codespace 运行 `npx --yes supabase login` 完成浏览器授权。

```bash
cd /workspaces/MicroHub &&
git fetch origin main &&
release_dir=$(mktemp -d /tmp/microhub-club.XXXXXX) &&
git worktree add --detach "$release_dir" origin/main &&
cd "$release_dir" &&
npx --yes supabase db push --remote=crigazdkmlwsynsjfvwf --skip-vault --dry-run
```

本次新增 `202611280002_club_administration.sql` 和 `202611280003_club_roster_groups.sql`。若上次活动签到迁移仍待应用，清单还会有 `202611280001_event_attendance.sql`。确认目标显示 MicroHub、清单与预期相符后，在同一个终端执行以下命令。

```bash
npx --yes supabase db push --remote=crigazdkmlwsynsjfvwf --skip-vault &&
npx --yes supabase functions deploy profile-avatar --remote=crigazdkmlwsynsjfvwf --use-api &&
npx --yes supabase migration list --remote=crigazdkmlwsynsjfvwf
```

检查新迁移的 Local 和 Remote 版本一致。用现有研教账号刷新网页，从头像菜单打开「学会后台」，核对概览和自己的身份。首次发布不会自动任命任何会长或副会长。
