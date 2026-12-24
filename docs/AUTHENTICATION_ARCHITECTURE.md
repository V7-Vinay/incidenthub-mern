# IncidentHub Authentication & Authorization Architecture

## 1. Overview
IncidentHub uses a dual-token authentication architecture combining:
- **Short-lived JWT Access Tokens** (`15m` default) returned in JSON responses and stored **only in frontend memory** (never in `localStorage` or `sessionStorage`).
- **Longer-lived JWT Refresh Tokens** (`7d` default) transported via **HTTP-only cookies** scoped to `/api/v1/auth` and tracked server-side as **SHA-256 hashes** in MongoDB (`RefreshTokenSession`).

## 2. Registration & Login Flows

### Registration (`POST /api/v1/auth/register`)
1. `registerValidator` validates `name`, `email`, and `password` (minimum 8 chars, uppercase + lowercase + digit) and normalizes `email` to lowercase.
2. `registerUser` checks for duplicate email (`409 Conflict`).
3. Creates a `User` with `role: "engineer"` hardcoded—clients cannot self-register as `admin`.
4. The Phase 1 `User` `pre("save")` hook hashes the password with `bcryptjs` (`10` salt rounds).
5. Returns `201 Created` with sanitized user profile (no password hash).

### Login (`POST /api/v1/auth/login`)
1. `loginValidator` validates `email` and `password`.
2. `loginUser` queries `User` with `.select("+password")`, checks `isActive`, and verifies the password via `bcrypt.compare`.
3. Invalid email, inactive account, or wrong password all return a generic `401 Unauthorized` (`"Invalid email or password"`) to prevent account enumeration.
4. Mints an access token and a unique refresh token (`jti: crypto.randomUUID()`), stores `sha256(refreshToken)` in `RefreshTokenSession`, sets the HTTP-only refresh cookie, and returns `{ user, accessToken }`.

## 3. Access-Token Lifecycle
- Signed with `JWT_SECRET` (minimum 32 characters enforced by `validateEnv()`) and `expiresIn: JWT_ACCESS_TOKEN_EXPIRES_IN` (`15m`).
- Payload contains `{ sub: userId, role, type: "access" }`.
- Sent on protected requests via `Authorization: Bearer <accessToken>`.

## 4. Refresh-Token Lifecycle & Rotation (`POST /api/v1/auth/refresh`)
1. Reads the refresh token from `req.cookies[REFRESH_TOKEN_COOKIE_NAME]`.
2. Verifies JWT signature, expiration, and `type === "refresh"`.
3. Hashes the raw token with SHA-256 and looks up `RefreshTokenSession`.
4. **Reuse Detection**: If `session.isRevoked` is `true`, all active sessions for that `userId` are immediately revoked (`updateMany`) and `401` is returned.
5. **Rotation**: Marks the current session `isRevoked = true` with `replacedByTokenHash`, creates a new `RefreshTokenSession`, sets the new HTTP-only cookie, and returns a fresh `{ user, accessToken }`.
6. MongoDB TTL index (`expiresAt`, `expireAfterSeconds: 0`) automatically purges expired sessions.

## 5. Logout & Session Revocation (`POST /api/v1/auth/logout`)
- Reads the refresh cookie, hashes it, and marks the matching `RefreshTokenSession` as `isRevoked: true` if active.
- Clears the refresh cookie using identical `refreshCookieOptions`.
- Safe and idempotent on repeated calls or when no cookie is present.

## 6. Cookie Security
Configured in `server/src/config/env.js` (`env.refreshCookieOptions`) and shared identically between `res.cookie` and `res.clearCookie`:
- `httpOnly: true` (inaccessible to client-side JavaScript)
- `secure: env.isProduction` (`true` in production HTTPS)
- `sameSite: env.isProduction ? "strict" : "lax"`
- `path: "/api/v1/auth"` (cookie is only sent to auth endpoints)

## 7. Authentication & RBAC Middleware
- **`authenticate`** (`server/src/middleware/auth.middleware.js`): Extracts Bearer token, verifies `type === "access"`, loads `User` from MongoDB, rejects missing/invalid/expired tokens or inactive users with `401`, and attaches sanitized `req.user`.
- **`authorize(...allowedRoles)`** (`server/src/middleware/authorize.middleware.js`): Separate authorization middleware supporting `"admin"` and `"engineer"`. Returns `401` if `req.user` is missing and `403` if `req.user.role` is not in `allowedRoles`.

## 8. API Endpoints (`/api/v1/auth`)

| Method | Endpoint | Auth Required | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | No | Register a new `engineer` user |
| `POST` | `/api/v1/auth/login` | No | Authenticate and issue access token + refresh cookie |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie | Rotate refresh token and issue new access token |
| `POST` | `/api/v1/auth/logout` | Refresh Cookie (optional) | Revoke session and clear refresh cookie |
| `GET` | `/api/v1/auth/me` | Bearer Access Token | Return authenticated user's safe profile |
