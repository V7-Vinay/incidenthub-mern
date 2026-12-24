# IncidentHub Project, Organization & Membership Architecture

## 1. Overview
IncidentHub separates **organization-level roles** (`admin`, `engineer` on `User` and `admin`, `member` on `OrganizationMember`) from **project-level roles** (`project_head`, `member` on `ProjectMember`).

- Any authenticated user can create a project and automatically becomes its `project_head`.
- The same user can be `project_head` in Project A and `member` in Project B.
- Organization roles (`admin`, `engineer`) never silently grant project membership or `project_head` privileges.

---

## 2. Database Models & Relationships
- **`Organization`** (`server/src/models/Organization.js`): `name`, `createdBy` (`User`).
- **`OrganizationMember`** (`server/src/models/OrganizationMember.js`): `organizationId`, `userId`, `role` (`admin | member`), `joinedAt` (unique `(organizationId, userId)`).
- **`Project`** (`server/src/models/Project.js`): `name`, `description`, `createdBy` (`User`), `organizationId` (nullable ref `Organization`), `isArchived`, timestamps.
- **`ProjectMember`** (`server/src/models/ProjectMember.js`): `projectId`, `userId`, `role` (`project_head | member`), `joinedAt` (unique `(projectId, userId)`).
- **`ProjectInvitation`** (`server/src/models/ProjectInvitation.js`): `projectId`, `email`, `invitedBy`, `tokenHash` (unique SHA-256 hash), `expiresAt` (non-TTL index preserving invitation history), `status` (`pending | accepted | declined | revoked | expired`), `respondedAt`.
- **`Incident`** (`server/src/models/Incident.js`): Includes required `projectId` (ref `Project`) with compound indexes `{ projectId: 1, status: 1, severity: 1, createdAt: -1 }`, `{ projectId: 1, createdAt: -1 }`, and `{ projectId: 1, assignedTo: 1 }`.

---

## 3. Permission Matrix

| Operation | `project_head` | `member` | Non-Member |
| --- | :---: | :---: | :---: |
| View project details & stats | Yes | Yes | 403 |
| Update / archive project | Yes | 403 | 403 |
| Invite eligible org members | Yes | 403 | 403 |
| Revoke invitations / remove members | Yes (cannot remove final `project_head`) | 403 | 403 |
| Create incident in project | Yes | Yes | 403 |
| Assign engineer on create / after create | Yes | 403 | 403 |
| View / edit incident details & status | Yes | Yes | 403 |
| Add comments & view activity | Yes | Yes | 403 |
| Permanently delete incident | Yes | 403 | 403 |

---

## 4. Invitation Lifecycle
1. `project_head` creates an invitation (`POST /api/v1/projects/:id/invitations` with `{ email }` or `{ userId }`).
2. Backend enforces active project, organization membership (when `project.organizationId` is set), no existing project membership (`409`), and no duplicate pending invitation (`409`).
3. Generates a 32-byte random token, stores only `sha256(token)` in `ProjectInvitation` (7-day expiration), and returns `invitationUrl` without logging raw tokens.
4. `GET /api/v1/invitations/:token` validates token and marks expired tokens `status: "expired"` (`410`).
5. `POST /api/v1/invitations/:token/accept` (or `PATCH /api/v1/invitations/by-id/:invitationId/respond`) verifies `req.user.email === invitation.email`, creates `ProjectMember` (`role: "member"`), and marks the invitation `accepted`.

---

## 5. Migration & Admin Provisioning
- **Role Migration (`team_head` -> `project_head`)**: Run `node server/src/scripts/migrateProjectHeadRole.js` (idempotent; safe to run multiple times).
- **Explicit Admin Provisioning**: Run `SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... node server/src/scripts/seedAdmin.js` (no default credentials are auto-seeded on startup).
