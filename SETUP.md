# MASS YOGA EVENT 2027 — Full setup and deployment guide

This guide starts from the downloaded ZIP and takes you through local testing, the live database, admin login and Vercel deployment.

## A. What the website uses

| Part | Service | What it does |
|---|---|---|
| Website | React + Vite | Public event pages and registration form |
| Database | Supabase PostgreSQL | Stores students, sponsors and website settings |
| Admin login | Supabase Auth | Email/password sign-in for authorised admins |
| Hosting | Vercel | Publishes the website on the internet |
| Development | Google Antigravity | Opens and runs the project code |

**Database choice: Supabase (PostgreSQL).** Vercel is only the website host; it is not the database.

## B. What is included

### Public website
- Event title, organiser, date, time, venue and district
- Registration fee (default ₹450)
- Student registration for **Classes 4 through 12 only**
- Parent/guardian and emergency contact details
- T-shirt sizes: Kids 24, Kids 26, Kids 28, Kids 30, S, M, L, XL and XXL
- T-shirt size deadline: **20 January 2027**
- UPI QR / UPI ID display (your uploaded QR image is included as `public/upi-qr.png`; UPI ID is prefilled as `nitheeshyuvaraj0@okhdfcbank`)
- Confirmed sponsor names and categories

### Admin dashboard
- Overview of registrations and sponsor totals
- View, edit and delete student registrations
- Verify payments manually
- Mark T-shirts distributed and certificates issued
- View T-shirt size counts and export registration CSV
- Add, edit and delete sponsor records
- Edit public website text, event date/time/venue, fee, target, contact details, logo URL, UPI details, QR URL, registration open/closed state and T-shirt deadline

### Database tables
- `registrations`: student details, unique registration code, size, consent, payment and distribution statuses
- `sponsors`: sponsor/company details, contact details, amount and status
- `site_settings`: editable public website content, stored as JSON
- `profiles`: user roles (`admin` or `user`)

Registration IDs are generated in the database in the format `MY27-000001`, `MY27-000002`, etc.

## C. Accounts and software you need

1. A computer (Windows, macOS or Linux).
2. Google Antigravity installed.
3. Node.js LTS installed. Use Node.js 20 LTS or a newer supported LTS release. Check at https://nodejs.org.
4. A Supabase account: https://supabase.com.
5. A GitHub account: https://github.com.
6. A Vercel account: https://vercel.com. You can sign in with GitHub.

You do not need to share your passwords, database password, UPI PIN, Supabase service-role key or private credentials with anyone.

## D. Create and configure the Supabase database

### D1. Create the Supabase project

1. Open a browser and go to **https://supabase.com**.
2. Click **Start your project** or **Sign in**.
3. Sign in to your Supabase account.
4. Open your organisation. If you do not have one, create the organisation as prompted.
5. Click **New project**.
6. Enter a project name, for example `mass-yoga-event-2027`.
7. Create a strong database password and save it privately in a password manager. Do not put it in the website code.
8. Select a region close to your users (choose India / Mumbai if available in the region list).
9. Choose the free plan if it meets your needs.
10. Click **Create new project** and wait until the project is ready.

### D2. Create the tables and security policies

1. In the Supabase project, look at the left sidebar.
2. Click **SQL Editor**.
3. Click **New query**.
4. On your computer, open the extracted project folder and open `supabase/schema.sql` in a text editor.
5. Select all the text in `schema.sql` and copy it.
6. Return to Supabase SQL Editor and paste the complete SQL into the query editor.
7. Click **Run**.
8. Wait for the success message. If Supabase shows an error, stop and resolve it before proceeding; do not continue with a partially created schema.

This SQL creates the tables, registration ID sequence, registration submission function and Row Level Security policies. The public can submit a registration through the database function, but cannot browse student records. Admin-only policies protect participant and sponsor management.

### D3. Create your admin login

1. In Supabase's left sidebar, click **Authentication**.
2. Open **Users**.
3. Click **Add user** / **Create new user**.
4. Enter the administrator email address you control.
5. Set a strong password and save it privately.
6. Confirm/create the user. If the screen offers an email-confirmation option, complete it as required.
7. Find the new user in the Users list and copy the **User UID** (UUID).
8. Return to **SQL Editor** and click **New query**.
9. Paste the SQL below, replacing the sample UUID with the exact User UID you copied:

```sql
insert into public.profiles (id, role)
values ('PASTE-THE-ADMIN-USER-UUID-HERE', 'admin')
on conflict (id) do update set role = 'admin';
```

10. Click **Run**. You have now granted that account the admin role.
11. Do not create a public admin registration page. Create admin users manually in Supabase only.

After creating all required admin users, consider turning off public user sign-ups in **Authentication → Settings / Providers → Email**, while keeping email/password sign-in enabled. The public event registration form does not use Supabase Auth; it calls the restricted registration database function.

### D4. Copy the safe frontend API values

1. In Supabase, click **Project Settings** (gear icon) in the left sidebar.
2. Open **API** (sometimes shown under **Data API / API Keys** depending on the dashboard version).
3. Copy the **Project URL**.
4. Copy the **anon / publishable public key**. The key name may be `anon` or `publishable` depending on the Supabase dashboard version.
5. Never copy the `service_role` / secret key into this website. Never expose the database password.

## E. Open the project in Google Antigravity

### E1. Extract the ZIP

1. Download `mass_yoga_event_full_website.zip` from this conversation.
2. Open your computer's **Downloads** folder.
3. Right-click the ZIP file.
4. Choose **Extract All…** (Windows) or **Extract** (macOS archive utility).
5. Open the extracted folder. Inside it, open the `mass-yoga-event-full` folder. You should see `package.json`, `src`, `supabase`, `.env.example` and `SETUP.md`.

### E2. Open the folder in Antigravity

1. Start **Google Antigravity**.
2. On the welcome screen, click **Open Folder**. If a project is already open, use **File → Open Folder**.
3. Browse to the extracted `mass-yoga-event-full` folder (not the ZIP itself and not its parent folder).
4. Select the folder and click **Open / Select Folder**.
5. If Antigravity asks whether you trust the folder, review and choose the trust option so the local project can run.

### E3. Open the integrated terminal and install packages

1. In Antigravity's top menu, click **Terminal**.
2. Click **New Terminal**.
3. In the terminal, check Node.js:

```bash
node -v
npm -v
```

4. If either command is not recognised, install Node.js LTS from https://nodejs.org, close Antigravity, reopen it and repeat the checks.
5. In the Antigravity terminal, run:

```bash
npm install
```

6. Wait until the install finishes and returns to the prompt. This downloads the packages listed in `package.json` into `node_modules`.

### E4. Add the Supabase connection to the local website

1. In Antigravity's file explorer, find `.env.example` in the project root.
2. Create a copy in the same folder and name the copy exactly `.env` (no `.txt` extension).
   - Windows File Explorer: right-click `.env.example` → Copy → Paste → rename the copy to `.env`.
   - Or use the terminal command for PowerShell: `Copy-Item .env.example .env`.
   - macOS/Linux terminal: `cp .env.example .env`.
3. Open `.env` in Antigravity.
4. Replace the placeholders with your own values:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

5. Save the file. Do not add quotes unless your value itself requires them. Do not add the service-role key.
6. `.env` is excluded by `.gitignore`; do not upload it to GitHub.

### E5. Run the website locally

1. Click the Antigravity terminal.
2. Run:

```bash
npm run dev
```

3. Wait for Vite to print a local address, normally `http://localhost:5173/`.
4. Hold Ctrl (Windows/Linux) or Cmd (macOS) and click the address in the terminal, or copy it into Chrome.
5. The event website should open.

Keep the terminal running while you test. To stop the server, click the terminal and press **Ctrl + C**.

## F. Test the registration and admin database connection

### F1. Test a student registration

1. Open the local website.
2. Scroll to **Student Registration**.
3. Enter test details for a student in Classes 4–12.
4. Choose a T-shirt size.
5. Tick the parent/guardian consent box.
6. Click **Submit Registration**.
7. The website should display a unique ID such as `MY27-000001`.
8. In Supabase, open **Table Editor → registrations** and confirm the test record appears.

Use dummy test information at this stage. Delete test records before opening the public website.

### F2. Test the admin login

1. On the public site, scroll to **Admin Dashboard** or click **Admin** in the top navigation.
2. Enter the admin email and password created in Supabase.
3. Click **Admin Login**.
4. If the admin role is set correctly, the dashboard appears.
5. Open **Registrations** to view test participants, edit a record, change payment status, mark T-shirt issued or certificate issued, and export CSV.
6. Open **Sponsors** to add a test sponsor, edit it, confirm it, and then delete the test record.
7. Open **Edit Public Website**, change a harmless test value, click **Save public website changes**, and confirm the public page updates.
8. Restore the final event details after testing.

If login succeeds but the page says the account has no admin role, repeat section D3 and check that the UUID in `profiles.id` exactly matches the Authentication user's UID.

## G. Configure the public event details

1. Sign in to the admin dashboard.
2. Open **Edit Public Website**.
3. Confirm the title, date, time, venue, district, fee (`450`), target (`1000`), event description, eligibility and inclusions.
4. Set the eligibility to **Classes 4–12 only**.
5. Confirm the T-shirt size deadline is **2027-01-20** (20 January 2027).
6. Enter the official contact phone/email.
7. Enter the foundation logo's publicly accessible image URL in `logo_url`.
8. The UPI ID is prefilled as `nitheeshyuvaraj0@okhdfcbank`. Confirm the foundation has authorised this account to receive event fees.
9. The QR image is included in the project at `public/upi-qr.png`; the website loads it from `/upi-qr.png`. You do not need to upload it separately. If replacing it, overwrite `public/upi-qr.png` or set `qr_url` to a public image URL.
10. Keep `registration_open` set to `true` when registration is ready to accept submissions. Set it to `false` to close registration.
11. Click **Save public website changes**.

Do not publish a personal UPI ID unless the foundation has authorised it for event collections. Never ask students to share their UPI PIN or OTP.

## H. Publish the project to GitHub

Vercel imports the source code from GitHub. Do not upload `.env`.

### Option 1 — Antigravity Source Control panel

1. In Antigravity, click the **Source Control** icon in the left activity bar.
2. Click **Initialize Repository** if the folder is not already a Git repository.
3. Review the changed files. Confirm `.env` and `node_modules` are not listed. `.gitignore` excludes them.
4. Enter a commit message such as `Initial Mass Yoga Event website`.
5. Click **Commit** (or the checkmark).
6. Click **Publish Branch** / **Publish to GitHub**.
7. Sign in to GitHub if asked and authorise Antigravity.
8. Choose **Publish to GitHub** and select a private or public repository. A private repository is recommended for the source project.
9. Confirm the publish action and wait until it completes.

### Option 2 — Terminal commands

1. Create an empty repository on https://github.com (click **New repository**; do not initialise it with a README if you are pushing this existing folder).
2. In Antigravity terminal, run the commands below, replacing the URL with your repository URL:

```bash
git init
git add .
git status
git commit -m "Initial Mass Yoga Event website"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/mass-yoga-event-2027.git
git push -u origin main
```

3. Before `git commit`, inspect `git status` and make sure `.env` is not included. If it is listed, stop and fix `.gitignore` before committing.

## I. Deploy on Vercel — click by click

1. Open **https://vercel.com**.
2. Click **Sign Up** or **Log In**.
3. Choose **Continue with GitHub** and authorise Vercel to access the repository you published.
4. From the Vercel dashboard, click **Add New… → Project**.
5. Find the `mass-yoga-event-2027` GitHub repository.
6. Click **Import**.
7. In **Configure Project**, set:
   - Framework Preset: **Vite**
   - Root Directory: `./` (the repository root containing `package.json`)
   - Build Command: `npm run build`
   - Output Directory: `dist`
8. Open **Environment Variables** in the same configuration screen.
9. Add the first variable:
   - Name: `VITE_SUPABASE_URL`
   - Value: your Supabase Project URL
   - Environment: Production, Preview and Development (select all applicable)
10. Add the second variable:
   - Name: `VITE_SUPABASE_ANON_KEY`
   - Value: your Supabase anon / publishable public key
   - Environment: Production, Preview and Development
11. Double-check that no database password or service-role key has been added.
12. Click **Deploy**.
13. Wait for the build and deployment to finish.
14. Click **Visit** to open the live website.
15. Test a registration and admin login on the live URL. Confirm the record appears in Supabase Table Editor.

If you add or change an environment variable later: open the Vercel project → **Settings → Environment Variables**, save the change, then open **Deployments** and redeploy the latest deployment so the new values are included.

## J. Connect your own domain

1. Buy/register the domain from a domain registrar.
2. In Vercel, open your project.
3. Click **Settings → Domains**.
4. Enter your domain, for example `www.yourdomain.in`.
5. Click **Add**.
6. Vercel displays the DNS records required for your registrar. Copy those exact records.
7. Open your domain registrar's DNS management page and add the records exactly as Vercel specifies.
8. Return to Vercel and wait for the domain status to show as configured/valid.
9. Choose the primary domain and enable the redirect between `www` and the root domain if desired.

No domain name is preconfigured. The uploaded UPI QR image is included in the project. Use the exact DNS values shown in your Vercel account; do not guess them.

## K. How data flows

1. A student fills the website form.
2. The form calls the Supabase `submit_registration` database function.
3. PostgreSQL validates the class (4–12), T-shirt size, parent consent, registration-open flag and T-shirt deadline.
4. PostgreSQL inserts the registration and generates the unique `MY27-xxxxxx` ID.
5. The student sees the registration ID on screen.
6. Admin signs in through Supabase Auth. The `profiles` table confirms the `admin` role.
7. Row Level Security allows admins to read/update/delete participant records and manage sponsors/site settings. Public visitors cannot list student registrations.
8. Admin changes are saved in Supabase and the public page reads the updated settings and confirmed sponsors.

## L. Google Sheets and payment limitations

- The website's primary registration database is Supabase. The admin can download **Export CSV / Sheets** from the Registrations tab and import that CSV into Google Sheets.
- Automatic Google Sheets synchronisation and Google Forms submission are **not included** in this source package. They require a separate Google Apps Script / Google API integration and credentials.
- The payment area displays your uploaded UPI QR and UPI ID, offers an `Open UPI app` link with the configured fee, and requires a transaction reference/UTR in the registration form. The admin checks the transaction in the authorised bank/UPI account and manually marks it verified. This is UPI intent + QR display, not a payment gateway or automatic bank confirmation.
- No payment gateway checkout, webhook or automatic payment verification is included.

## M. Security and privacy before public launch

- Keep Supabase Row Level Security enabled. Do not disable RLS to fix a permissions issue.
- Never put the Supabase `service_role` / secret key or database password in `.env` variables beginning with `VITE_`, GitHub, browser code or Vercel frontend settings.
- Keep administrator accounts limited to trusted event organisers. Use strong unique passwords and enable MFA where available.
- Add CAPTCHA / bot protection and rate limiting before accepting public registrations at scale.
- Publish a privacy notice explaining why student, guardian and emergency contact data is collected, who can access it, how long it is retained and how a parent can request correction/deletion.
- Because many participants are minors, obtain written school permission and parent/guardian consent, and follow applicable child-data privacy requirements.
- Restrict access to CSV exports; they contain personal information.
- Test with dummy data and remove test registrations before opening the live form.
- Confirm the venue, permissions, first aid/medical arrangements and T-shirt supplier delivery plan separately.

## N. Troubleshooting

**`Supabase is not configured`**
- Check the `.env` filename and both variable names exactly.
- Restart `npm run dev` after editing `.env`.
- On Vercel, add the variables under Project Settings → Environment Variables and redeploy.

**Admin login works but no admin dashboard appears**
- Confirm the exact Authentication User UID is present in `public.profiles` with role `admin`.
- Check the browser has the correct deployed Supabase URL.

**Registration returns an RLS / permission error**
- Confirm the entire `supabase/schema.sql` completed successfully in the correct Supabase project.
- Confirm the `submit_registration` function exists and the SQL grants execute permission to `anon` and `authenticated`.
- Do not solve this by making the registrations table publicly readable.

**Vercel build fails**
- Check the project root contains `package.json`.
- Confirm the build command is `npm run build` and output directory is `dist`.
- Open Vercel → Deployments → select the failed deployment → Build Logs, and inspect the first error.
- In Antigravity, run `npm install` and then `npm run build` to reproduce the error locally.

**The admin cannot update a record**
- Confirm the signed-in user's UUID has the `admin` role in `public.profiles`.
- Confirm the policies from `supabase/schema.sql` are present.


## O. Updated UPI QR setup (important for an existing Supabase project)

The uploaded QR image is bundled in `public/upi-qr.png`. It decodes to the UPI payee `nitheeshyuvaraj0@okhdfcbank`. The public payment panel shows the QR, UPI ID and event fee, and the form requires the UPI transaction reference/UTR. The website also offers an `Open UPI app` link which passes the configured fee to a supported UPI app.

If you already ran an earlier version of `supabase/schema.sql`, do this one-time update:

1. Open your Supabase project dashboard.
2. Click **SQL Editor** in the left sidebar.
3. Click **New query**.
4. Open `supabase/schema.sql` in Antigravity or a text editor.
5. Copy the final section titled `UPI QR defaults and existing-project upgrade` (the last SQL block).
6. Paste it into the Supabase SQL editor and click **Run**.
7. Confirm the query reports success. This sets the default UPI ID and QR image path only when the existing values are blank.
8. If you had previously configured a different UPI ID intentionally, do not run that default-upgrade block; instead retain your authorised UPI settings and update only `qr_url` to `/upi-qr.png` if you want this bundled QR image.

### Run the website in Antigravity — exact terminal sequence

1. Open Antigravity and choose **File → Open Folder**.
2. Select the extracted `mass-yoga-event-full` folder.
3. Choose **Terminal → New Terminal**.
4. Run `node -v` and press Enter. Then run `npm -v` and press Enter.
5. Run `npm install` and wait for it to finish.
6. In the left Explorer, right-click `.env.example`, choose **Copy**, right-click the project root folder, choose **Paste**, and rename the copied file to `.env`. (If the OS hides dotfiles, create a new file named `.env`.)
7. Open `.env` and replace the two sample values with your Supabase Project URL and anon/publishable public key. Save with **Ctrl+S**. Never paste the service-role key here.
8. Return to **Terminal → New Terminal** (or the existing terminal) and run `npm run dev`.
9. Wait for Vite to print a local address, normally `http://localhost:5173/`.
10. Hold **Ctrl** and click the address, or copy it into Chrome.
11. Scroll to **Student Registration**. Confirm the QR image loads and the UPI ID reads `nitheeshyuvaraj0@okhdfcbank`. Scan the QR using a second phone or test the **Open UPI app** link on a phone. Do not make a real test payment unless you intend to.
12. Confirm the UPI transaction reference/UTR field is required. Use dummy student details for a test registration only after you have set up Supabase.
13. Test admin login, sponsor management, payment verification and website editing.
14. Stop the local server with **Ctrl+C** in the terminal.
15. Before deployment, run `npm run build`. Continue only if it finishes without errors.

### Push the updated version and redeploy

If the GitHub repository already exists:

1. In Antigravity, click **Source Control** on the left.
2. Review the changed files. Confirm `.env` is not listed. The QR image `public/upi-qr.png` should be included.
3. Enter commit message `Add event UPI QR payment integration` and click **Commit**.
4. Click **Push** / **Sync Changes**.
5. Open Vercel in your browser and select the existing project.
6. Click **Deployments**.
7. The latest GitHub push should trigger a deployment automatically. If it does not, open the latest deployment menu and choose **Redeploy**, or use **Deployments → Redeploy**.
8. Wait for the deployment status to become **Ready**, then click **Visit**.
9. On the live site, test that `/upi-qr.png` loads and that the payment section displays the QR and UPI ID. Submit a dummy registration only if you have a safe test setup.

If this is the first deployment, follow sections H and I above to create/publish the GitHub repository and import it into Vercel. In Vercel, use Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`, and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project environment variables before clicking **Deploy**.
