================================================================================
                    SECURE CAMPUS PORTAL - README
================================================================================

This document consolidates all project information, installation steps, and 
API documentation into a single reference file.

--------------------------------------------------------------------------------
 1. PROJECT OVERVIEW & FEATURES
--------------------------------------------------------------------------------
A comprehensive, secure student-only campus portal with a strong focus on 
cybersecurity, built with React, Node.js, and MongoDB.

Key Features:
- User Management: Institutional email validation (@nuv.ac.in), role-based access.
- Authentication: JWT, Two-Factor Authentication (Email + Authenticator App).
- Communication: Encrypted 1-to-1 messaging (AES-256) and Group Chats.
- Admin Panel: User management, login anomaly detection, full audit logging.
- Security Dashboard: Active session termination, trusted locations tracking.

--------------------------------------------------------------------------------
 2. TECHNOLOGY STACK
--------------------------------------------------------------------------------
Backend:
- Node.js & Express (API Server)
- MongoDB & Mongoose (Database)
- JWT & bcryptjs (Auth & Hashing)
- Speakeasy (2FA integration)
- Helmet & Express Rate Limit (Security Headers)

Frontend:
- React 18 & React Router DOM
- Tailwind CSS (Styling)
- Zustand (State Management)
- Axios (HTTP requests with interceptors)

--------------------------------------------------------------------------------
 3. SECURITY HIGHLIGHTS (OWASP TOP 10 COMPLIANCE)
--------------------------------------------------------------------------------
This project successfully addresses the OWASP Top 10 vulnerabilities:
- A01 Broken Access Control: Robust RBAC and authorization checks.
- A02 Cryptographic Failures: AES-256 message encryption, bcrypt passwords.
- A03 Injection: Parameterized queries in Mongoose.
- A04 Insecure Design: Security-first architecture.
- A05 Security Misconfig: Helmet and secure CORS/Headers setup.
- A07 Authentication Failures: Mandatory 2FA options & JWT best practices.
- A09 Logging & Monitoring: Geolocation, IP tracking, and granular audit logs.

--------------------------------------------------------------------------------
 4. INSTALLATION & QUICK START GUIDE
--------------------------------------------------------------------------------
PREREQUISITES:
Node.js (v16+), MongoDB (v4.4+) running locally or via Atlas.

STEP 1: INSTALL MONGODB (Windows Example)
1. Download MongoDB Community Edition from mongodb.com.
2. Install as a service.
3. Run `mongod --version` to verify.

STEP 2: BACKEND SETUP
1. cd backend
2. npm install
3. cp .env.example .env
4. Fill in `.env` variables:
   - MONGODB_URI=mongodb://localhost:27017/secure-campus-portal
   - JWT_SECRET=your_jwt_secret
   - EMAIL_USER=your_gmail
   - EMAIL_PASS=your_app_password
5. npm run dev 
(Backend starts on http://localhost:5000)

STEP 3: FRONTEND SETUP
1. cd frontend
2. npm install
3. echo REACT_APP_API_URL=http://localhost:5000/api > .env
4. npm start 
(Frontend starts on http://localhost:3000)

STEP 4: IF ALREADY INSTALLED
1. Open Terminal 1: run `cd backend` then `npm start`
2. Open Terminal 2: run `cd frontend` then `npm start`
(After which the project will run on localhost)

Your application is now running securely!

--------------------------------------------------------------------------------
 5. PROJECT ARCHITECTURE
--------------------------------------------------------------------------------
backend/
 ├── models/       -> Database structures (User, Chat, AuditLog)
 ├── routes/       -> HTTP Endpoints (auth, admin, chat, user)
 ├── controllers/  -> Core logic (e.g., authController)
 ├── middleware/   -> Auth gatekeeping, input validation
 └── server.js     -> App entry point

frontend/
 ├── src/
 │   ├── pages/    -> React Views (Login, Dashboard, Register, Security)
 │   ├── api/      -> Axios Interceptors & Configurations
 │   ├── stores/   -> Zustand Auth Store
 │   └── App.jsx   -> Router and UI shell

--------------------------------------------------------------------------------
 6. API ENDPOINTS SUMMARY (Base: http://localhost:5000/api)
--------------------------------------------------------------------------------
AUTHENTICATION
- POST /auth/register      (Register new user)
- POST /auth/login         (Login & 2FA initialization)
- POST /auth/verify-otp    (Submit 2FA OTP)
- POST /auth/setup-2fa     (Configure authenticator app)
- POST /auth/change-pwd    (Update password)

USER & SESSIONS
- GET  /users/profile      (Fetch User info)
- GET  /users/login-history(View login audits & IP)
- GET  /users/sessions     (View active sessions)
- DEL  /users/sessions/:id (Force terminate device)

CHAT & MESSAGING
- GET  /chat/one-to-one/:id (Fetch encrypted chat room)
- POST /chat/one-to-one/:id/messages (Send AES-encrypted message)
- POST /chat/groups        (Create group channel)

ADMINISTRATION
- GET  /admin/dashboard    (Admin overview stats)
- GET  /admin/users        (Manage users & roles)
- GET  /admin/audit-logs   (Global security logs)

--------------------------------------------------------------------------------
 7. DEPLOYMENT CHECKLIST
--------------------------------------------------------------------------------
[ ] Enforce HTTPS/SSL across all domains.
[ ] Change default JWT Secrets and Refresh Tokens.
[ ] Store MongoDB connection URI securely without hardcoding.
[ ] Set NODE_ENV=production in both environments.
[ ] Establish strict CORS policies allowing only the production frontend URL.

================================================================================
Congratulations! Your Secure Campus Portal is fully configured and ready for use.
