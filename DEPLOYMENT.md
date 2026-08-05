# Deployment Guide

This project deploys as two services:

- Backend API: `supabase-migration/` (Active production backend - Express + Supabase Postgres)
- Frontend SPA: `rori-hotel/client`

**Note:** `rori-hotel/server` is the legacy MongoDB backend, kept as a rollback reference only. It is not deployed.

Use real credentials only in your hosting provider's environment-variable UI. Do not commit secrets.

## Backend: Render

**Active Production Backend (Supabase):**

Recommended settings:

- Root directory: `supabase-migration`
- Build command: `npm install`
- Start command: `node server.js`
- Health check path: `/health`

Required environment variables:

```env
NODE_ENV=production
PORT=5001
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URL_PROD=https://your-frontend.example.com
CLOUDINARY_CLOUD_NAME=your-cloudinary-cloud
CLOUDINARY_API_KEY=your-cloudinary-key
CLOUDINARY_API_SECRET=your-cloudinary-secret
EMAIL_USER=your-email@example.com
EMAIL_PASS=your-email-app-password
```

Optional environment variables:

```env
CLIENT_URL=http://localhost:3000
CLOUDINARY_UPLOAD_PRESET=your-upload-preset
```

---

**Legacy Backend (MongoDB - Not Deployed):**

If you need to deploy the legacy `rori-hotel/server` backend:

- Root directory: `rori-hotel/server`
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`

Additional required variable for legacy backend only:

```env
MONGODB_URI=mongodb+srv://username:password@cluster.example.mongodb.net/rori-hotel?retryWrites=true&w=majority
```

## Frontend: Vercel

Recommended settings:

- Root directory: `rori-hotel/client`
- Build command: `npm run build`
- Output directory: `dist`

Required environment variable:

```env
VITE_API_URL=https://your-backend.example.com/api
```

## Pre-Deploy Checklist

**Active Backend (Supabase):**
- `npm --prefix supabase-migration run lint` (if lint script exists)
- Backend `/health` returns `200`
- `CLIENT_URL_PROD` matches the Vercel frontend URL

**Frontend:**
- `npm --prefix rori-hotel/client run build`
- `VITE_API_URL` matches the Render backend API URL

**Integration Tests:**
- HR login works
- Student registration works
- File upload works
- Certificate download works through authenticated routes

## Operations

- Rotate secrets if they were ever pasted into documentation, chat, screenshots, or git.
- Enable Supabase database alerts and monitoring.
- Configure regular Supabase backups (automatic with Supabase Pro plan).
- Monitor Render logs and `/health`.
- Move generated certificate storage to durable object storage if certificates must survive Render disk resets.

**Note:** If using the legacy MongoDB backend, enable MongoDB Atlas alerts and configure regular MongoDB backups instead.

See `docs/production-readiness.md` for the production validation, certificate storage, backup, monitoring, and rotation runbook.
