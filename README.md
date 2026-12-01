# Internship OBE Portal

Outcome-Based Education (OBE) Internship, Rubric Definition, Marks Entry, Admin Dashboard, and HOD Dashboard web application.

## Pages
- `/` (`index.html`) — Internship Details & Rubric Entry Form
- `/marks.html` — Marks Entry & Placement Conversion Form
- `/admin.html` — Admin Dashboard (Password: `Adcet@123`)
- `/hod_dashboard.html` — Department HOD Dashboard (Passwords: `CSE@2026`, `MECH@2026`, etc.)

## Run Locally
```bash
npm start
```
Open `http://localhost:3000`.

## Deploy to Render
1. Push this repository to GitHub.
2. In Render, click **New +** → **Web Service** (or **Blueprint** using `render.yaml`).
3. Connect your GitHub repository.
4. Use:
   - **Runtime:** Node
   - **Build Command:** *(leave empty)*
   - **Start Command:** `node server.mjs`
5. *(Optional for permanent persistence across redeploys on paid plans)*: Add a Persistent Disk mounted at `/var/data` and set environment variable `DATA_DIR=/var/data`.
