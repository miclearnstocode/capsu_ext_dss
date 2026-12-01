# CAPSU Extension Services DSS

The Next.js app uses a Flask API and MySQL. Flask handles accounts, sessions, campus access, A1/A2/A3 submissions and reviews, approved records, notifications, and supporting documents.

## Run locally on Windows

Use Node.js, Python, and a running MySQL 8 server. In a MySQL administrative session, create an empty database and an application account. Replace the sample password.

```sql
CREATE DATABASE capsu_ext_dss CHARACTER SET utf8mb4;
CREATE USER 'capsu'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-local-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES
ON capsu_ext_dss.* TO 'capsu'@'127.0.0.1';
```

From the repository root, start Flask in PowerShell.

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
$env:MYSQL_PASSWORD = 'replace-with-a-local-password'
backend/.venv/Scripts/python.exe -m flask --app backend.app init-db
backend/.venv/Scripts/python.exe -m backend.app
```

Start Next.js in another terminal.

```powershell
npm ci
npm run dev
```

Open [the local app](http://localhost:3000). New accounts are Staff and need a campus assignment before they can submit. In MySQL, add your actual campuses and reporting quarters and assign campus and role values to registered accounts.

```sql
USE capsu_ext_dss;
INSERT INTO campus (campus) VALUES ('Main Campus');
INSERT INTO quarter (`quarter`, `year`) VALUES (1, 2026), (2, 2026), (3, 2026), (4, 2026);
UPDATE tbl_users SET campus_id = (SELECT id FROM campus WHERE campus = 'Main Campus')
WHERE email = 'staff@example.edu';
UPDATE tbl_users SET role = 'Admin'
WHERE email = 'admin@example.edu';
```

Flask defaults to MySQL at `127.0.0.1:3306`, user `capsu`, and database `capsu_ext_dss`. Override them with `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, and `MYSQL_DATABASE`. Set `MYSQL_SSL_CA` to the CA certificate path for a remote MySQL server using verified TLS. Set `UPLOAD_DIR` to a persistent directory for attachments. Its default is `backend/uploads`.

For deployment, keep Flask private and set `FLASK_API_URL` in Next.js before building if Flask is at a different address. Serve Next.js over HTTPS and preserve the public Host header through the proxy. Secure session cookies are enabled by default in production. Serve Flask from the repository root using `backend/.venv/Scripts/waitress-serve.exe --listen=127.0.0.1:5400 backend.app:app`.

Run `backend/.venv/Scripts/python.exe -m flask --app backend.app purge-sessions` periodically to remove expired sessions.

## Database layout

The schema includes the supplied CAPSU reporting tables. The training workflow writes to `a1_tbl_trainings`, `a3_tbl_program_rate`, and `a3a_tbl_program_rate_timeliness`. The `form_training` table links training records to app submissions. The app's verification and approved-records screens show records with that link.

Running `init-db` on a database with the supplied reporting schema adds the app workflow tables. For databases initialized with the earlier JSON-based app schema, initialize a separate database. The command leaves the earlier database untouched.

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

The importer preserves IDs, checks that attachment files exist, and rolls back database inserts on failure. Confirm the exported rows use `Staff` or `Admin` roles and have valid campus and user references. Accounts with bcrypt password hashes can sign in with their existing passwords. Accounts without a usable password hash require a separate account migration. Users sign in again after cutover. New signups use a local password and start with an unassigned campus.
