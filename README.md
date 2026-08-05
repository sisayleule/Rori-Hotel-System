# Rori Hotel Internship Management System

Rori Hotel IMS is a React and Express application for managing internship applications, HR review, supervisor evaluations, student messaging, journals, results, and certificates.

## Project Structure

- `rori-hotel/client` - Vite React frontend
- `supabase-migration/` - Active production backend (Express + Supabase Postgres). This is what's deployed on Render.
- `rori-hotel/server` - Legacy backend (Express + MongoDB). Kept temporarily as a rollback reference. Not deployed.
- `.github/workflows/ci.yml` - build and syntax-check workflow

The root `package.json` is kept as a convenience runner for local development.

## Prerequisites

- Node.js 22 or newer
- Supabase project (Postgres connection + service role key)
- Cloudinary credentials for file uploads
- Gmail app password if email notifications are enabled

**Note:** MongoDB is only needed if running the legacy `rori-hotel/server` backend. The active production backend uses Supabase Postgres.

## Environment

Never commit real secrets. Use the example files as templates:

- `supabase-migration/.env.example` - Active backend environment variables
- `rori-hotel/client/.env.example` - Frontend environment variables
- `rori-hotel/server/.env.example` - Legacy backend (only if running the old MongoDB backend)

For local development, create `supabase-migration/.env` and `rori-hotel/client/.env` as needed.

## Install

```bash
npm install
npm --prefix rori-hotel/client install
npm --prefix supabase-migration install
```

**Note:** To install the legacy backend dependencies, use `npm --prefix rori-hotel/server install`

## Run Locally

**Active Backend (Supabase):**
```bash
cd supabase-migration
npm install
node server.js
```

**Frontend:**
```bash
cd rori-hotel/client
npm install
npm run dev
```

Default URLs:

- Frontend: `http://localhost:3000`
- Backend (Active): `http://localhost:5001`
- Health check: `http://localhost:5001/health`

**Legacy Backend (if needed):**
```bash
cd rori-hotel/server
npm install
npm run dev
# Runs on http://localhost:5000
```

## Checks

```bash
npm run lint
npm run build
npm run test:smoke
```

`test:smoke` expects the backend to be running. Set `SMOKE_LOGIN_EMAIL` and `SMOKE_LOGIN_PASSWORD` to include a login success check.

## Deployment

- Deploy `supabase-migration/` (active backend) to Render or another Node host.
- Deploy `rori-hotel/client` to Vercel or another static frontend host.
- Set `VITE_API_URL` in the frontend environment to the backend API URL, for example `https://your-backend.example.com/api`.
- Set all backend secrets in the host environment, not in git.

See `DEPLOYMENT.md` for the deployment checklist.
