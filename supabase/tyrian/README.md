# Tyrian owners' app: going live

Without the two settings below this branch runs as a demo with example data.

1. **Supabase**: make a new, empty project (region: EU). Do not reuse the general Continuum project.
2. **SQL Editor**: paste all of `setup.sql` and press Run, once. The result shows the coach's personal sign-up code.
3. **Authentication > URL Configuration**: set the Site URL to the address of the app, and add `<address>/auth/confirm**` to the redirect URLs.
4. **Authentication > Sign In / Providers > Email**: keep "Confirm email" on.
5. **Vercel > project > Settings > Environment Variables**, for Preview, branch `tyrian-live`:
   - `NEXT_PUBLIC_TYRIAN_SUPABASE_URL` = the Project URL
   - `NEXT_PUBLIC_TYRIAN_SUPABASE_KEY` = the publishable (anon) key. Never the secret / service_role key.
6. **Redeploy** the branch. The settings are read at build time.
7. Open `/signup`, use the coach's email address and the code from step 2.

Before real owners use it: own SMTP sender for the emails, a paid Supabase plan with backups,
a privacy policy, and a signed data processing agreement.
