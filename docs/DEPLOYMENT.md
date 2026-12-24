# IncidentHub Deployment Guide

This guide documents the production deployment configuration for IncidentHub across:

- **Frontend:** Vercel (`client/`)
- **Backend:** Render (`server/`)
- **Database:** MongoDB Atlas

Both `client/package.json` and `server/package.json` specify Node.js LTS compatibility (`^20.19.0 || >=22.12.0`).

---

## 1. MongoDB Atlas Setup

1. Create a MongoDB Atlas cluster (M0 Sandbox or higher; Atlas replica sets support `runInOptionalTransaction`).
2. **Database Access:** Create a dedicated database user with `readWrite` permissions on the target database (for example, `incidenthub`).
3. **Network Access:**
   - Add Render's outbound IP addresses to the Atlas IP Access List, or allow `0.0.0.0/0` if using a Render tier without static outbound IPs (paired with a strong password).
4. **Connection String:** Copy the `mongodb+srv://` connection string for `MONGODB_URI` and set `MONGODB_DB_NAME` explicitly (the backend passes `dbName` to `mongoose.connect`, overriding any path in the URI).
5. On startup, the backend automatically initializes all 12 collections and creates their indexes via `server/src/config/initDatabase.js`.

---

## 2. Render Configuration (Backend)

Create a **Web Service** in Render connected to the repository:

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `server` |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Health Check Path** | `/api/v1/health` |

### Required Render Environment Variables

| Variable | Value / Guidance |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` (required behind Render's reverse proxy so `express-rate-limit` reads client IPs accurately) |
| `MONGODB_URI` | MongoDB Atlas `mongodb+srv://...` connection string |
| `MONGODB_DB_NAME` | Target database name (e.g., `incidenthub`) |
| `JWT_SECRET` | Cryptographically random secret, **at least 32 characters** |
| `CLIENT_URL` | Explicit Vercel origin(s), comma-separated, no trailing slash (e.g., `https://your-app.vercel.app`) |

### Optional Render Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `JWT_ACCESS_TOKEN_EXPIRES_IN` | `15m` | Access token TTL |
| `JWT_REFRESH_TOKEN_EXPIRES_IN` | `7d` | Refresh token & cookie TTL |
| `REFRESH_TOKEN_COOKIE_NAME` | `refreshToken` | Refresh cookie name |
| `MONGODB_SERVER_SELECTION_TIMEOUT_MS` | `10000` | Atlas server selection timeout (ms) |
| `MONGODB_CONNECT_TIMEOUT_MS` | `10000` | Atlas socket connect timeout (ms) |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Global `/api` rate-limit window (15 min) |
| `RATE_LIMIT_MAX` | `100` | Global `/api` max requests per window |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` | Auth (`/login`, `/register`) window (15 min) |
| `AUTH_RATE_LIMIT_MAX` | `20` (prod) / `1000` (dev) | Auth max attempts per window |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Graceful shutdown force-exit timeout (ms) |

---

## 3. Vercel Configuration (Frontend)

Create a project in Vercel connected to the repository:

| Setting | Value |
| :--- | :--- |
| **Root Directory** | `client` |
| **Framework Preset** | `Vite` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |

### Required Vercel Environment Variables

| Variable | Value / Guidance |
| :--- | :--- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api/v1` (no trailing slash) |

Production builds validate `VITE_API_URL` in `client/src/api/axios.js` and throw an explicit configuration error if it is missing or invalid rather than falling back to `localhost`.

### SPA Routing (`client/vercel.json`)

`client/vercel.json` configures a rewrite so direct navigation and browser refreshes on client-side routes (`/login`, `/register`, `/projects`, `/projects/:id`, `/incidents/:id`, `/invitations/:token`, etc.) serve `/index.html` without interfering with static assets under `/assets/` or `/favicon.svg`.

---

## 4. Cookie & CSRF Configuration

Refresh tokens are stored in an `HttpOnly` cookie scoped to `path: "/api/v1/auth"`:

- **Development (`NODE_ENV !== "production"`):** `httpOnly: true`, `secure: false`, `sameSite: "lax"`.
- **Production (`NODE_ENV === "production"`):** `httpOnly: true`, `secure: true`, `sameSite: "none"`.
- Cookie creation (`res.cookie`) and clearing (`res.clearCookie`) both spread `env.refreshCookieOptions` so attributes match across login, refresh, and logout.

### CSRF Protection

Because cross-site Vercel → Render deployments require `SameSite=None`, `server/src/middleware/csrf.middleware.js` (`verifyCookieCsrfOrigin`) protects `POST /api/v1/auth/refresh` and `POST /api/v1/auth/logout`:

- Validates the request `Origin` (or `Referer` origin fallback) against `env.allowedOrigins` (`CLIENT_URL`).
- In production (`NODE_ENV=production`), requests missing both `Origin` and `Referer` are rejected with `403`.

### Third-Party Cookie Limitations & Custom Domains

When the frontend is hosted on `*.vercel.app` and the backend on `*.onrender.com`, browsers treat the refresh cookie as a **third-party cookie**. Browsers with strict tracking prevention (e.g., Safari ITP, Chrome Incognito, or Privacy Sandbox restrictions) may block third-party cookies, preventing silent session refresh on page reload.

**Recommended for Production:** Bind both apps to subdomains of the same root domain (for example, `https://app.yourdomain.com` on Vercel and `https://api.yourdomain.com` on Render). Because both share the same eTLD+1 (`yourdomain.com`), the refresh cookie becomes first-party and is not blocked by third-party cookie restrictions.

---

## 5. CORS Configuration

- Configured in `server/src/app.js` using `env.allowedOrigins` parsed from `CLIENT_URL`.
- `credentials: true` is enabled for cookie-authenticated requests.
- Wildcard origins (`*`) and malformed URLs are rejected by `validateEnv()` in `NODE_ENV=production`.
- To allow multiple origins (e.g., primary domain + custom domain), set `CLIENT_URL` as a comma-separated list:
  `CLIENT_URL=https://app.yourdomain.com,https://your-app.vercel.app`

---

## 6. Health Checks

- **`GET /api/v1/health`**: Returns HTTP `200` when Mongoose is connected (`readyState === 1`) and HTTP `503` when the database is unavailable.
- **`GET /`**: Returns HTTP `200` JSON confirming the API process is running.

---

## 7. Deployment Verification Checklist

1. **Backend Health:** Visit `https://<render-url>/api/v1/health` and confirm HTTP `200` with `"database": "connected"`.
2. **CORS & Auth:** Open the Vercel URL, sign in, and verify `POST /api/v1/auth/login` sets the `refreshToken` cookie (`HttpOnly`, `Secure`, `SameSite=None`).
3. **Session Persistence:** Refresh the browser on a protected route (e.g., `/incidents` or `/projects`) and confirm:
   - Vercel serves the SPA without a `404`.
   - `POST /api/v1/auth/refresh` succeeds with `200` and restores the session.
4. **Logout:** Sign out and verify `POST /api/v1/auth/logout` clears the cookie and redirects to `/login`.
5. **Rate Limiting:** Verify `RateLimit-*` headers are present on `/api` and `/api/v1/auth/login` responses.

---

## 8. Seeding Demo Data

An idempotent demo seed script is provided at `server/src/scripts/seedDatabase.js` (`npm run seed` in `server/`). It provisions 10 demo users (`engineer` role), 3 projects, 17 project memberships, 18 incidents, 8 comments, and corresponding `Activity` records without modifying or deleting existing records.

- **Local / Development:**
  ```bash
  cd server
  npm run seed
  ```
- **Production (MongoDB Atlas):** Requires explicit confirmation when `NODE_ENV=production`:
  ```bash
  cd server
  npm run seed -- --confirm-production
  ```
  *(Or set `SEED_CONFIRM_PRODUCTION=true`.)*
- **Demo Password:** Defaults to `DemoPass123!` (or `SEED_DEMO_PASSWORD` if set). Demo accounts use `@incidenthub.demo` emails (e.g., `alex.morgan@incidenthub.demo`, `sarah.chen@incidenthub.demo`).
