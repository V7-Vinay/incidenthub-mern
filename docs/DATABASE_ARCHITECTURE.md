# IncidentHub – Database Architecture

## 1. Overview

IncidentHub uses MongoDB as its primary database and Mongoose as its Object Data Modeling (ODM) library.

The database follows a document-oriented design using four primary collections:

- Users
- Incidents
- Comments
- Activities

The database is designed to support incident reporting, assignment, investigation, status tracking, and historical activity monitoring.

## 2. Collection Design

### 2.1 Users

Stores registered users and their authentication information.

Key fields:
- name
- email
- password
- role
- isActive
- createdAt
- updatedAt

The email field uses a unique index to prevent duplicate accounts.

Passwords are stored as bcrypt hashes rather than plaintext.

### 2.2 Incidents

Stores all reported incidents.

Key fields:
- title
- description
- severity
- status
- category
- affectedService
- reportedBy
- assignedTo
- resolvedAt
- createdAt
- updatedAt

The reportedBy and assignedTo fields reference documents in the Users collection.

### 2.3 Comments

Stores investigation discussions associated with incidents.

Key fields:
- incidentId
- userId
- content
- createdAt
- updatedAt

Each comment references an incident and the user who created it.

### 2.4 Activities

Maintains the historical record of important incident-related events.

Key fields:
- incidentId
- performedBy
- action
- description
- metadata
- createdAt

Activities record events such as incident creation, status changes, severity changes, and assignment updates.

Activity records are designed to be append-only.

## 3. Collection Relationships

The database uses ObjectId references to establish relationships.

- One user can report multiple incidents.
- One user can be assigned multiple incidents.
- One incident can contain multiple comments.
- One user can create multiple comments.
- One incident can have multiple activity records.
- One user can perform multiple activities.

Mongoose references and populate() are used to retrieve related documents when required.

## 4. Embedding vs Referencing

IncidentHub primarily uses referencing instead of embedding.

This decision is based on the following considerations:

- Users are shared across multiple incidents.
- Comments can grow independently.
- Activity records require chronological querying.
- Independent collections allow more flexible querying and maintenance.

## 5. Indexing Strategy

Indexes are used to improve frequently executed database queries.

Planned indexes include:

- Unique index on Users.email.
- Indexes on Incident.status and Incident.severity.
- Indexes on Incident.assignedTo and Incident.reportedBy.
- Index on Comment.incidentId.
- Compound index on Activity.incidentId and Activity.createdAt.

Indexes are selected based on expected query patterns.

## 6. Data Integrity and Validation

Mongoose schemas enforce:

- Required fields.
- Allowed enum values.
- String length constraints.
- Valid ObjectId references.
- Unique email addresses.
- Appropriate data types.

Application-level validation and business rules provide additional protection.

## 7. Conclusion

The database architecture separates authentication data, incident information, investigation discussions, and historical activities into independent collections.

This design supports maintainability, structured querying, and future expansion of IncidentHub.


## 5. Project, Organization & Invitation Collections (Phase 6 Enhancement)

- **Organizations & OrganizationMembers**: Normalized organization membership (`organizationId`, `userId`, `role: "admin" | "member"`, unique `(organizationId, userId)`).
- **Projects**: `name`, `description`, `createdBy`, `organizationId`, `isArchived`.
- **ProjectMembers**: Normalized project membership (`projectId`, `userId`, `role: "project_head" | "member"`, unique `(projectId, userId)`).
- **ProjectInvitations**: Hashed invitation tokens (`tokenHash`), `email`, `expiresAt` (indexed without TTL deletion to preserve invitation history), `status` (`pending | accepted | declined | revoked | expired`).
- **Incidents (`projectId`)**: Every incident belongs to a `Project` via required `projectId` with compound indexes on `(projectId, status, severity, createdAt)` and `(projectId, assignedTo)`.
