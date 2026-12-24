# IncidentHub Project & Membership Architecture

## 1. Overall Architecture

IncidentHub is a MERN-stack incident management application structured around **project-scoped collaboration**:

- **Backend (`server/`):** Express 5 REST API (`/api/v1/*`) backed by MongoDB and Mongoose 9. Uses JWT access tokens (in-memory on the client) paired with rotating `HttpOnly` refresh token cookies (`RefreshTokenSession`).
- **Frontend (`client/`):** React 19 + Vite 8 + React Router 7 + Tailwind CSS v4 SPA. State is managed via `AuthContext` (authentication & session restoration) and `ProjectContext` (active project selection).

---

## 2. Core Membership Models & Responsibilities

### `ProjectMember` (Authoritative Permission Model)
**File:** `server/src/models/ProjectMember.js`  
**Responsibilities:**
- Links a `User` to a `Project` with a project-scoped role: `"project_head"` or `"member"`.
- **Controls all project and incident authorization.**
- Enforced by `assertProjectAccess`, `assertProjectHead`, and `getAccessibleProjectIds` in `server/src/services/project.service.js`.
- Only `"project_head"` members can update/archive a project, invite or remove project members, revoke project invitations, delete incidents, or assign/unassign engineers to incidents.
- All project members (`"project_head"` and `"member"`) can list/view project incidents, create incidents, update incident details/status, and add comments.

### `ProjectInvitation`
**File:** `server/src/models/ProjectInvitation.js`  
**Responsibilities:**
- Manages pending, accepted, declined, revoked, and expired invitations to join a specific `Project`.
- Stores a SHA-256 `tokenHash` for link-based acceptance (`/invitations/:token`) and supports in-app acceptance/decline (`/api/v1/invitations/:id/respond`).
- Accepting an invitation atomically transitions the invitation to `"accepted"` and creates a `ProjectMember` record with `role: "member"`.

### `Team` (Global Team Directory)
**File:** `server/src/models/Team.js`  
**Responsibilities:**
- Represents a standalone global team owned by a user with global `User.role === "admin"` (`headId`, unique per admin) and an array of `members`.
- Managed via `/api/v1/teams/*` (`server/src/routes/team.routes.js`, `server/src/services/team.service.js`).
- **Does not grant access to projects or incidents.**

### `TeamInvitation`
**File:** `server/src/models/TeamInvitation.js`  
**Responsibilities:**
- Tracks invitations (`pending`, `accepted`, `declined`, `cancelled`) for the standalone global `Team` directory.
- Accepting a `TeamInvitation` adds the user to `Team.members`, **not** to any `ProjectMember` collection.

---

## 3. Global Team vs Project-Level Membership

| Aspect | Global Team (`Team` / `TeamInvitation`) | Project Membership (`ProjectMember` / `ProjectInvitation`) |
| :--- | :--- | :--- |
| **Scope** | Global directory (1 team per `admin` user) | Per-project (`projectId` + `userId` unique pair) |
| **Roles** | `User.role` (`admin` / `engineer`) | `ProjectMember.role` (`project_head` / `member`) |
| **Incident Access** | None | **Full authorization control** |
| **Project Access** | None | **Full authorization control** |
| **API Surface** | `/api/v1/teams/*` | `/api/v1/projects/*`, `/api/v1/invitations/*` |
| **Frontend Usage** | Legacy API client (`team.api.js`) | `TeamPage.jsx`, `ProjectDetailsPage.jsx`, `ProjectContext.jsx` |

> **Important:** `ProjectMember` is the single authoritative permission model for all project and incident operations. Global `User.role === "admin"` does not bypass `ProjectMember` checks on projects or incidents.

---

## 4. Relationship Between Users, Teams, Projects, and Incidents

```
User (auth identity + global role: admin | engineer)
 ├── Team / TeamInvitation (/api/v1/teams/* — standalone directory, no project permissions)
 └── ProjectMember (projectId, userId, role: project_head | member)
      └── Project
           ├── ProjectInvitation (pending/accepted/declined/revoked/expired)
           └── Incident (projectId, reportedBy, assignedTo)
                ├── Comment (incidentId, userId)
                └── Activity (incidentId, performedBy, action)
```

1. **Users** authenticate via `/api/v1/auth/*`.
2. **Projects** are created by any authenticated user, who automatically becomes `"project_head"` in `ProjectMember`.
3. **Project Access & Invitations:** `TeamPage.jsx` uses `/api/v1/projects/*` and `/api/v1/invitations/*` to invite users into the selected project and manage `ProjectMember` records.
4. **Incidents:** Every incident belongs to a `Project`. Access to read, create, update, comment on, or view activity for an incident requires a `ProjectMember` record for that incident's `projectId`.
5. **Member Removal:** Removing a `ProjectMember` immediately revokes project/incident access (`403`), unassigns the user from active (`open` / `in_progress`) incidents in that project with `ENGINEER_ASSIGNED` activity logs, and preserves historical attribution on `resolved` / `closed` incidents.

---

## 5. API Boundaries

- **Auth:** `/api/v1/auth/*` (`register`, `register-team-head`, `login`, `refresh`, `logout`, `me`)
- **Projects & Project Members:** `/api/v1/projects/*` (governed by `ProjectMember`)
- **Project Invitations:** `/api/v1/invitations/*` (validate/accept token, list/respond incoming)
- **Incidents, Comments & Activity:** `/api/v1/incidents/*` (governed by `ProjectMember`)
- **Global Teams (Legacy/Directory):** `/api/v1/teams/*` (preserved for backward compatibility; governed by `authorize("admin")` and `Team`)
- **Organizations:** `/api/v1/organizations/*` (optional org scoping for project invitations when `project.organizationId` is set)
