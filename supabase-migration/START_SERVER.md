# Starting the Supabase Backend Server Locally

## Prerequisites

Ensure your `.env` file in `supabase-migration/` contains:
```env
SUPABASE_URL=https://lgkhqoaonpdpqwfzibdi.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
JWT_SECRET=your_jwt_secret
PORT=5001
```

## Commands to Run

### 1. Navigate to supabase-migration folder
```bash
cd "c:\Users\HP\Downloads\rori-hotel-internship-management-system (1)\supabase-migration"
```

### 2. Install dependencies (first time only)
```bash
npm install
```

This will install:
- express (web framework)
- cors (CORS middleware)
- helmet (security headers)
- morgan (request logging)
- express-rate-limit (rate limiting)
- bcryptjs (password hashing)
- jsonwebtoken (JWT authentication)
- multer (file uploads)
- nodemailer (email service)
- pdfkit (certificate generation)
- @supabase/supabase-js (Supabase client)
- dotenv (environment variables)

### 3. Start the server
```bash
npm run dev
```

OR directly:
```bash
node server.js
```

## Expected Output

You should see:
```
✅ Environment variables validated
📦 Supabase URL: https://lgkhqoaonpdpqwfzibdi.supabase.co
📁 Static files served from: c:\Users\HP\Downloads\rori-hotel-internship-management-system (1)\supabase-migration\uploads

╔══════════════════════════════════════════════════════════════════════╗
║                                                                      ║
║          🚀 SUPABASE BACKEND SERVER STARTED SUCCESSFULLY            ║
║                                                                      ║
╚══════════════════════════════════════════════════════════════════════╝

📍 Server running on:        http://localhost:5001
🌍 Mode:                     development
🗄️  Database:                 Supabase Postgres
🔐 Supabase URL:             https://lgkhqoaonpdpqwfzibdi.supabase.co

📡 Available endpoints:
   GET  /                    - Server status
   GET  /health              - Health check
   POST /api/auth/register   - Register new user
   POST /api/auth/login      - Login user
   GET  /api/students        - Get students (protected)
   GET  /api/users           - Get users (HR only)
   POST /api/scores          - Submit supervisor score
   GET  /api/college-manager - College manager endpoints
   ... and 7 more route modules

✨ Ready to accept connections!
```

## Testing the Server

Once running, test with:

### Status Check
```bash
curl http://localhost:5001/
```

Expected response:
```json
{
  "message": "Rori Hotel Supabase API is running",
  "status": "ok",
  "environment": "development",
  "database": "Supabase Postgres",
  "port": 5001
}
```

### Health Check
```bash
curl http://localhost:5001/health
```

### Test Login (with existing user)
```bash
curl -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"hr@rorihotel.com\",\"password\":\"hr123456\"}"
```

## Port Configuration

- **Supabase Backend:** http://localhost:5001
- **MongoDB Backend (if running):** http://localhost:5000 (or 5001)
- **Frontend (Vite):** http://localhost:5173

No port conflicts - both backends can run simultaneously.

## Stopping the Server

Press `Ctrl+C` in the terminal running the server.

## Troubleshooting

### Error: "Missing required environment variables"
- Check that `supabase-migration/.env` exists
- Verify SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and JWT_SECRET are set

### Error: "EADDRINUSE: address already in use"
- Another process is using port 5001
- Change PORT in .env to 5002 or 5003
- Or stop the other process

### Error: "Cannot find module"
- Run `npm install` to install all dependencies
- Check that you're in the correct directory
