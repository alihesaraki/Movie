# MOVIES watchlist - Login options

No key or password is stored in the source code. You type everything on the login screen.
Technical notes for developers: [DEVELOPER.md](DEVELOPER.md).

## Login fields

| Field | Required | What to enter | Where to find it | Where it is stored |
|---|---|---|---|---|
| **Project URL** | Yes | The address of your Supabase project, e.g. `https://abcdxyz.supabase.co`. Must start with `https://` (`http://localhost` is also accepted). | Supabase dashboard > Project Settings > Data API > *Project URL* | This browser only |
| **Publishable (anon) key** | Yes | The public key of your project. It starts with `sb_publishable_` (older projects: the `anon public` key). | Supabase dashboard > Project Settings > API Keys > *Publishable key* | This browser only |
| **OMDb key** | No | Your free OMDb key. It enables automatic posters and title search. Without it, you can still add titles manually. | https://www.omdbapi.com/apikey.aspx (open the activation link in the email, or the key will not work) | Your account in the database (`user_settings` table); only you can read it |
| **Username** | Yes | The name of the user created in Supabase Auth, **without** `@example.com`. | Supabase dashboard > Authentication > Users (user email is `username@example.com`) | Not stored; only the session is kept in this browser |
| **Password** | Yes | The password of that user. | Set when the user was created | Never stored |

The first three fields are inside the collapsible **Supabase connection** section. It opens automatically until a connection is saved.

Do **not** enter a Supabase `secret` or `service_role` key. The form rejects it.

## First sign-in
1. In Supabase, run `db/supabase.sql` once (SQL Editor > New query > paste > Run).
2. In Supabase, create the user: Authentication > Users > Add user, email `username@example.com`, tick **Auto Confirm User**.
3. Open the site, fill in the fields above, and press **Sign in**.

## Later sign-ins
- **Same browser:** Project URL and key are already filled in. Enter only Username and Password.
- **New browser or device:** enter Project URL and Publishable key again. Leave the OMDb key empty; it is read from your account automatically after sign-in.
- **Change the OMDb key:** Settings > Sign out, then sign in again with the new key in the OMDb field.
- **Clearing browser data** removes the saved Project URL and key from that device. Your data in Supabase is not affected.
