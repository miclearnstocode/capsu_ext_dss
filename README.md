# CAPSU ExTract+ : A Web- Based Tracking and Tracking  System for Submission, Evaluation , Monitoring and Validation

The Next.js app uses a Flask API and MySQL. Flask handles accounts, sessions, campus access, A1/A2/A3 submissions and reviews, approved records, notifications, and supporting documents.

## Run locally on Windows

Use Node.js, Python, and a running MySQL 8 server. In a MySQL administrative session, create an empty database and an application account. Replace the sample password.

```sql
CREATE DATABASE extension_dss CHARACTER SET utf8mb4;
CREATE USER 'capsu'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-local-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES
ON extension_dss.* TO 'capsu'@'127.0.0.1';
```

From the repository root, start Flask in PowerShell.

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
$env:MYSQL_USER = 'capsu'
$env:MYSQL_PASSWORD = 'replace-with-a-local-password'
backend/.venv/Scripts/python.exe -m flask --app backend.app init-db
backend/.venv/Scripts/python.exe -m backend.app
```

Start Next.js in another terminal.

```powershell
npm ci
npm run dev
```

Open [the local app](http://localhost:3004). New accounts are Staff and need a campus assignment before they can submit. In MySQL, add your actual campuses and reporting quarters and assign campus and role values to registered accounts.

```sql
USE extension_dss;
INSERT INTO campus (campus) VALUES ('Main Campus');
INSERT INTO quarter (`quarter`, `year`) VALUES (1, 2026), (2, 2026), (3, 2026), (4, 2026);
UPDATE tbl_users SET campus_id = (SELECT id FROM campus WHERE campus = 'Main Campus')
WHERE email = 'staff@example.edu';
UPDATE tbl_users SET role = 'Admin'
WHERE email = 'admin@example.edu';
```

Flask defaults to MySQL at `127.0.0.1:3306`, user `root`, an empty password, and database `extension_dss`. For local MySQL configured with passwordless root, create the database and omit the `MYSQL_USER` and `MYSQL_PASSWORD` assignments above. Set `MYSQL_USER` and `MYSQL_PASSWORD` explicitly for a dedicated app account. Override the connection address and database with `MYSQL_HOST`, `MYSQL_PORT`, and `MYSQL_DATABASE`. Set `MYSQL_SSL_CA` to the CA certificate path for a remote MySQL server using verified TLS. Set `UPLOAD_DIR` to a persistent directory for attachments. Its default is `backend/uploads`.

For deployment, keep Flask private and set `FLASK_API_URL` in Next.js before building if Flask is at a different address. Serve Next.js over HTTPS and preserve the public Host header through the proxy. Secure session cookies are enabled by default in production. Serve Flask from the repository root using `backend/.venv/Scripts/waitress-serve.exe --listen=127.0.0.1:5400 backend.app:app`.

Run `backend/.venv/Scripts/python.exe -m flask --app backend.app purge-sessions` periodically to remove expired sessions.

### Google sign-in

Create a [Google OAuth web application client](https://developers.google.com/identity/openid-connect/openid-connect) and add the exact callback URL to its authorized redirect URIs. The local callback is `http://localhost:3004/auth/google/callback`. Use your public HTTPS callback URL in production.

Set `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_REDIRECT_URI` in both the Next.js environment and `backend/.env`. Set `GOOGLE_OAUTH_CLIENT_SECRET` only in the Flask environment. Apply `backend/migrations/013_google_sign_in.sql` after the preceding migrations on existing databases, then restart both services.

New users select a campus and register with a verified `@capsu.edu.ph` Google Workspace account. Registration assigns their selected campus immediately. Existing users sign in to their CAPSU account first, then select **Connect Google account** in **My Account** and choose the Google account with the same email. Google sign-in uses the connected Google account identifier on future visits.

## Registration and campus assignment

Older registrations may still have a campus request in `registration_campus_requests`. A database administrator can use the following queries to find those accounts and assign the campus.

```sql
SELECT u.email, c.campus
FROM registration_campus_requests r
JOIN tbl_users u ON u.id = r.user_id
JOIN campus c ON c.id = r.campus_id
WHERE u.campus_id IS NULL;

UPDATE tbl_users u
JOIN registration_campus_requests r ON r.user_id = u.id
SET u.campus_id = r.campus_id
WHERE u.email = 'staff@example.edu' AND u.campus_id IS NULL;
```

## Database layout

The schema includes the supplied CAPSU reporting tables. The training workflow writes to `a1_tbl_trainings`, `a3_tbl_program_rate`, and `a3a_tbl_program_rate_timeliness`. The `form_training` table links training records to app submissions. The app's verification and approved-records screens show records with that link.

Running `init-db` on a database with the supplied reporting schema adds the app workflow tables. For databases initialized with the earlier JSON-based app schema, initialize a separate database. The command leaves the earlier database untouched.

## Verification notifications and quarterly reports

Staff with an assigned campus can submit training records and a supporting document. The submission form opens in a dialog and remains open until you choose Close. The selected reporting quarter is the reporting period. Flask calculates inclusive training days and applies duration weights of 1.00 for one day, 1.25 for two days, 1.50 for three or four days, and 2.00 for five or more days. Survey rating totals must match their response counts.

Run `init-db` after upgrading to add the verification email outbox. Staff can only access reports for their assigned campus. Admins can run campus or university-wide reports. Reports support printing and CSV export.

When an Admin approves or rejects a pending submission, the app records the decision, an in-app notification for the submitting institution, and an email in the outbox. Configure SMTP in the Flask environment to deliver email immediately:

```powershell
$env:SMTP_HOST = 'smtp.example.edu'
$env:SMTP_PORT = '587'
$env:SMTP_SECURITY = 'starttls'
$env:SMTP_FROM = 'extension@example.edu'
$env:SMTP_USERNAME = 'extension@example.edu'
$env:SMTP_PASSWORD = 'replace-with-the-mail-account-password'
```

The supported `SMTP_SECURITY` values are `starttls` (default), `ssl`, and `plain`. Keep credentials in the deployment's secret store. The app attempts delivery when a decision is saved and retains failed messages in the outbox. Run the retry worker continuously with the same Flask and database environment:

```powershell
backend/.venv/Scripts/python.exe -m flask --app backend.app deliver-verification-emails --watch
```

The Training Reports page provides quarterly general and evaluation reports from approved training records, including duration weights and response-weighted survey summaries. Its Monitoring report reads campus-quarter indicators from the `monitoring` table; populate that table for each campus and quarter to include those indicators. The university-wide report sums count indicators and reports the average of available funds-utilization rates.

## Import Supabase records

Pause writes in the old app before exporting. Keep the exports private because they include password hashes and personal information. Export these tables as UTF-8 CSVs with headers from your own Supabase project. A CSV for an empty table still needs its headers.

| File | Source and columns |
| --- | --- |
| `tbl_campus.csv` | `public.tbl_campus` with `id, campus` |
| `tbl_users.csv` | Join `auth.users` to `public.tbl_users` by ID. Include `id, email, password_hash, username, first_name, middle_name, last_name, avatar_url, campus_id, role, position, updated_at`. Export `auth.users.encrypted_password` as `password_hash`. |
| `tbl_forms.csv` | `public.tbl_forms` with `id, form, status, document_status, campus_id, submitted_by, created_at, latest_change` |
| `training_activities.csv` | `"A1".a_tbl_training_activities` with `id, form_id, support_file_path` and the existing training field columns, including `quarter_id` if available |
| `tbl_activity_log.csv` | `public.tbl_activity_log` with `id, form_id, action, document_status, done_by, done_at, created_at` |
| `tbl_notifications.csv` | `public.tbl_notifications` with `id, form_id, status, reason, notified_to, notified_by, read_by_user, created_at` |

Initialize a fresh MySQL database using the schema command. Copy objects from the `a1-training-activities` bucket into `UPLOAD_DIR`, preserving object keys as relative paths. Then run this command with the same database and upload environment variables as Flask.

```powershell
backend/.venv/Scripts/python.exe -m flask --app backend.app import-supabase C:/path/to/private-exports
```

Seed `quarter` with the original quarter IDs when the training export contains `quarter_id`. For rows without a quarter ID, the importer uses the quarter of the training start date or the form creation date.

The importer preserves IDs, checks that attachment files exist, and rolls back database inserts on failure. Confirm the exported rows use `Staff` or `Admin` roles and have valid campus and user references. Accounts with bcrypt password hashes can sign in with their existing passwords. Accounts without a usable password hash require a separate account migration. Users sign in again after cutover.

## Sign-in rate limiting

Run `init-db` against the configured app database after upgrading to create the login counter table. Flask allows five sign-in requests per IP in a 15-minute window, counting all requests to the login endpoint. Requests above the limit receive HTTP 429. The window starts with the first attempt and blocked requests do not extend it. Run `backend/.venv/Scripts/python.exe -m flask --app backend.app purge-login-limits` periodically to remove expired counters.

In local development, Next.js and Flask communicate over loopback and share that IP's allowance. To track individual client IPs in a deployment, set a shared, random `LOGIN_PROXY_SECRET` in the Next.js and Flask server environments. Set `TRUSTED_CLIENT_IP_HEADER=X-Real-IP` in Next.js and configure your public reverse proxy to overwrite that header with the client address. Keep ports 3004 and 5400 private behind the proxy. Flask only trusts the client IP sent by Next.js when the shared secret matches.

Use an ingress request limit as well to stop high-volume traffic before it reaches Next.js, including repeated page loads. For example, put these directives in the NGINX `http` and `server` contexts, respectively. This example assumes NGINX receives requests directly from clients.

```nginx
# In the http context
limit_req_zone $binary_remote_addr zone=capsu_auth:10m rate=3r/s;

# In the server context
location ~ ^/(login|register)/?$ {
    limit_req zone=capsu_auth burst=10 nodelay;
    limit_req_status 429;
    proxy_set_header Host $http_host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_pass http://127.0.0.1:3004;
}
```

## Extension data submissions

The submission forms and review list use the tables in the supplied `extension_dss.sql` dump that contain `submission_id`, `user_id`, and `decision_status`. Apply any missing migrations in `backend/migrations` in order. Run `003_submission_quarters.sql` once before using the quarter dropdowns. It adds a reference to `quarter.id` on each submission table. New submissions must choose a quarter. Existing submissions without an assigned quarter remain visible under All quarters.

Staff entries receive their `user_id` from the active session, and the database assigns `submission_id` and the initial `Pending` decision. The generated `trainings.persons_trained_weighted` value is intentionally not editable. Notifications are recorded for Admins when a submission is created and for Staff when its overall decision status changes.

### Google Drive attachments

Install the updated backend requirements and enable the Google Drive API in the backend's Google Cloud project. Use a dedicated service account with Content manager access to the destination shared drive so the backend can upload, download, and trash its attachments. Set `GOOGLE_DRIVE_FOLDER_ID=19jV4jDuw0CIEx8e37NVzeuSrcGD8vXXa` for the submissions folder and configure Application Default Credentials for that service account. If using a service account key, set `GOOGLE_APPLICATION_CREDENTIALS` to its JSON file path outside the repository. Set those variables in the Flask process environment or in the ignored `backend/.env` file, then restart Flask.

Submission forms that accept attachments allow multiple files up to 20 MB combined per save. Most forms accept PDFs; IEC Materials accepts PDFs, images, and other file types. Apply `backend/migrations/007_submission_attachments.sql`, `backend/migrations/010_submission_attachment_document_type.sql`, and `backend/migrations/011_awards_support_link.sql` to existing databases. Advisory submissions require a document type for each PDF: TNA/Request, Program, Pictures, Certificate, Attendance Sheet, Evaluation, or Other. Data on Trainings/ Extension submissions require each supporting PDF to be identified as TNA/FGD/Brainstorming Request, Program, Pictures, Certificate, Attendance Sheet, or Evaluation. Extension Program submissions require each PDF to be identified as an MOA or Board Resolution; Linkages submissions accept MOA PDFs. Awards submissions use an optional HTTP(S) support link instead of new PDF uploads. The backend creates or reuses `Campus / Quarter / Form / Submission name (#ID)` under the configured root and prefixes the attachment filename with the submission ID. Later uploads reuse the same folder for the submission within that campus, quarter, and form. Campus comes from the staff account. The current schema stores quarter names without a year. Staff can edit and replace attachments on Pending, On hold, and Rejected submissions. Editing an On hold or Rejected submission returns it to Pending and notifies evaluators. Accepted submissions are locked. The backend saves the replacement before it removes the selected file from the submission. Existing files retain their links and locations. The application serves Drive uploads through the existing authenticated attachment endpoint. Previously saved local attachments still use `UPLOAD_DIR`.
