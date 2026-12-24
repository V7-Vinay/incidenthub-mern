# IncidentHub Project & Team Management Architecture

## 1. Overview
IncidentHub organizes incidents, team membership, and analytics into **isolated Projects**. Users can belong to multiple projects with distinct project-level roles (`team_head` or `member`), while retaining their global authentication role (`admin` or `engineer`).

## 2. Database Models & Relationships
- **`Project`** (`server/src/models/Project.js`): `name`, `description`, `createdBy` (ref `User`), `isArchived`, timestamps.
- **`ProjectMember`** (`server/src/models/ProjectMember.js`): Normalized membership join model with `projectId` (ref `Project`), `userId` (ref `User`), `role` (`team_head | member`), `joinedAt`. Enforces uniqueness on `(projectId, userId)` and indexes `userId` for fast project listing.
- **`ProjectInvitation`** (`server/src/models/ProjectInvitation.js`): `projectId`, `email`, `invitedBy`, `tokenHash` (unique SHA-256 hash), `expiresAt` (TTL index `expireAfterSeconds: 0`), `status` (`pending | accepted | revoked | expired`), `respondedAt`.
- **`Incident`** (`server/src/models/Incident.js`): Includes required `projectId` (ref `Project`) with compound indexes `{ projectId: 1, status: 1, severity: 1, createdAt: -1 }`, `{ projectId: 1, createdAt: -1 }`, and `{ projectId: 1, assignedTo: 1 }`.

## 3. Role & Permission Model
- **Project Creator (`team_head`)**: Automatically assigned `role: "team_head"` in `ProjectMember` inside a MongoDB transaction when creating a project. Can update/archive the project, invite members, revoke invitations, remove members, assign engineers, delete incidents, and manage all project incidents.
- **Project Member (`member`)**: Can view the project and its team, create incidents in the project, view all project incidents/comments/activity/stats, add comments, and update incident status/progress. Cannot self-promote to `team_head`.
- **Platform Admin (`admin`)**: Retains administrative access across projects.

## 4. Invitation Lifecycle
1. Team Head submits `POST /api/v1/projects/:id/invitations` with `{ email }`.
2. Backend checks the project is active, target email is not already a member (`409`), and no active pending invitation exists (`409`).
3. Generates a 32-byte random token, stores only `sha256(token)` in `ProjectInvitation` (7-day expiration), and returns `invitationUrl` (`/invitations/:token`) to copy/share without logging the raw token.
4. `GET /api/v1/invitations/:token` validates the token, returning `410` if expired.
5. `POST /api/v1/invitations/:token/accept` (authenticated) verifies `req.user.email === invitation.email` (`403` on mismatch), creates `ProjectMember` (`role: "member"`), and marks the invitation `accepted` atomically.

## 5. Project-Scoped Incident Management
Every incident operation (`create`, `list`, `getById`, `update`, `delete`, `assign`, `status`, `comments`, `activity`, `stats`) verifies project membership via `assertProjectAccess(projectId, actor)` (or `assertProjectTeamHead` for delete/assign). Cross-project access returns `403 Forbidden`.

## 6. API Endpoints

### Projects (`/api/v1/projects`)
- `POST /api/v1/projects` — Create project (creator becomes `team_head`)
- `GET /api/v1/projects` — List projects accessible to current user
- `GET /api/v1/projects/:id` — Get project overview, members, recent incidents & activity
- `PATCH /api/v1/projects/:id` — Update project details (`team_head` only)
- `DELETE /api/v1/projects/:id` — Archive project (`team_head` only)
- `POST /api/v1/projects/:id/invitations` — Create invitation link (`team_head` only)
- `GET /api/v1/projects/:id/invitations` — List pending invitations (`team_head` only)
- `DELETE /api/v1/projects/:id/invitations/:invitationId` — Revoke invitation (`team_head` only)
- `DELETE /api/v1/projects/:id/members/:userId` — Remove member (`team_head` only)

### Invitations (`/api/v1/invitations`)
- `GET /api/v1/invitations/:token` — Validate invitation token
- `POST /api/v1/invitations/:token/accept` — Accept invitation (authenticated, email-matched)

### Project-Scoped Incidents (`/api/v1/incidents`)
- `POST /api/v1/incidents` (requires `projectId` in body)
- `GET /api/v1/incidents?projectId=...`
- `GET /api/v1/incidents/stats?projectId=...`
