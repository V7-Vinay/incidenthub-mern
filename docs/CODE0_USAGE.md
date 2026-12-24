## Activity 1: MongoDB Database Architecture Review & Implementation

### Objective
Conduct a comprehensive review of IncidentHub's MongoDB database implementation to evaluate schema design, field validations, ObjectId relationships, indexing strategy, password security, data integrity, and database connection error handling. Identify potential issues and obtain recommendations for improvements without modifying existing project files.

### Prompt Given to Code0
Analyze the MongoDB database implementation in the project.

Inspect the Mongoose models for User, Incident, Comment, and Activity, along with the database connection.

Evaluate:
1. Schema design and field definitions.
2. Required fields and enum validations.
3. ObjectId references and relationships.
4. Indexing strategy.
5. Password storage and security.
6. Potential data integrity issues.
7. Database connection error handling.

Do not modify any files.

Provide a review of potential issues and explain your recommendations.


### What Code0 Suggested

Code0 reviewed the MongoDB implementation and identified the following improvements:

1. **Schema Validation:** Add email format validation, password length restrictions, incident text length limits, and explicit status validation.

2. **Data Integrity:** Maintain consistency between incident status and `resolvedAt`. Implement appropriate handling of related documents when users or incidents are deleted.

3. **ObjectId Relationships:** Validate engineer assignments to ensure that only active users with the engineer role can be assigned to incidents.

4. **Indexing:** Review existing indexes based on actual query patterns and consider additional indexes only when required.

5. **Password Security:** Implement password hashing using bcrypt, password comparison during authentication, and protection against exposing password hashes.

6. **Update Validation:** Enable Mongoose validators in update operations using `runValidators: true`.

7. **Transaction Management:** Consider MongoDB transactions for operations involving multiple related documents.

8. **Activity Metadata:** Introduce structured validation for activity metadata to maintain consistency across different activity types.

9. **Database Connection:** Validate environment variables, improve startup error handling, configure connection timeouts, and use environment-specific database names.

10. **Credential Security:** Rotate potentially exposed MongoDB credentials and verify that sensitive credentials are not present in Git history or deployment logs.


### Independent Verification

- Reviewed the existing Mongoose schemas for User, Incident, Comment, and Activity.
- Verified MongoDB Atlas connectivity.
- Executed a temporary database test script covering user creation, duplicate email rejection, incident creation, invalid severity rejection, missing required fields, comment creation, and activity creation.
- Verified ObjectId relationships using Mongoose `populate()`.
- Tested incident retrieval using status-based queries.
- Identified password hashing and additional schema validation as improvements requiring implementation.

### Changes Actually Made

- `server/src/models/User.js`: Added email regex validation, `name` (`minlength: 1`, `maxlength: 100`), `password` (`minlength: 8`), and a `pre("save")` `bcryptjs` hashing hook guarded by `isModified("password")`.
- `server/src/models/Incident.js`: Added `minlength: 1` and `maxlength` (`title`: 200, `description`: 5000, `affectedService`: 150) and marked `status` as `required: true`.
- `server/src/config/database.js`: Validated `MONGODB_URI` and `MONGODB_DB_NAME` before connecting and replaced the hardcoded `"incidenthub"` `dbName` with `process.env.MONGODB_DB_NAME`.
- `server/.env.example`: Added `MONGODB_DB_NAME=incidenthub`.
- `server/tests/testDatabase.js`: Updated connection to use `connectDB()` and removed the duplicate `mongoose.connect()` call.
- `server/tests/models.test.js` & `server/tests/database.test.js`: Added Jest tests for schema validation, password hashing, and database environment configuration.

### Final Outcome

Completed the Phase 1 MongoDB architecture review and implemented the targeted schema validation, password hashing, and database configuration improvements.

All verification tests passed: 18/18 Jest tests (`models.test.js` and `database.test.js`) and 10/10 checks in `testDatabase.js`.