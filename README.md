# IncidentHub 🚨
### Incident Management Platform

IncidentHub is a full-stack incident management platform designed to help teams report, track, assign, and resolve incidents through a centralized workspace.

It provides project-based collaboration, role-based access control, incident lifecycle management, team invitations, activity tracking, and analytics.

🔗 **Live Application:** [https://incidenthub-mern.vercel.app](https://incidenthub-mern.vercel.app)  
📦 **GitHub Repository:** [https://github.com/V7-Vinay/incidenthub-mern](https://github.com/V7-Vinay/incidenthub-mern)

---

## 🔑 Demo Access

You can explore IncidentHub using the following demo accounts.

**Live Application:** [IncidentHub](https://incidenthub-mern.vercel.app/)

| Role | Email | Password | Scope |
|---|---|---|---|
| **Team Head** | `alex.morgan@incidenthub.demo` | `DemoPass123!` | Project Head of *IncidentHub Backend* and *IncidentHub Frontend* |
| **Member** | `james.wilson@incidenthub.demo` | `DemoPass123!` | Member of *IncidentHub Backend* (Alex Morgan) and *Infrastructure Monitoring* (Sarah Chen) |

> **Note:** These are demonstration accounts created specifically for project evaluation. You can explore project management, team collaboration, incident tracking, and role-based access control.

---

## 📌 Features & Functionality

### 🔐 Authentication & Authorization
- User registration and login.
- JWT-based authentication.
- Short-lived access tokens and HTTP-only refresh token cookies.
- Refresh token rotation and session management.
- Role-based access control.

### 📁 Project & Team Management
- Create and manage projects.
- Team Heads can invite members to projects.
- Invitation-based project membership.
- Users can participate in multiple projects.
- Project-level access control and isolation.

### 🚨 Incident Management
- Create, view, update, and track incidents.
- Categorize incidents by severity and status.
- Assign incidents to team members.
- Search, filter, sort, and paginate incidents.
- Add comments and maintain incident activity history.
- Track incident resolution timestamps.

### 📊 Dashboard & Analytics
- Centralized incident dashboard.
- Incident statistics and status summaries.
- Visual analytics and charts.
- Project-specific incident insights.

### 🛡️ Security & Reliability
- Password hashing using bcrypt.
- Protected API routes and authorization middleware.
- Input validation and centralized error handling.
- Helmet security headers and CORS configuration.
- CSRF Origin/Referer validation for cookie-authenticated refresh and logout endpoints.
- Atomic refresh-token rotation with reuse detection and cross-tab coordination.
- Rate limiting for API and authentication endpoints.
- Backend-enforced project-level authorization.
- Graceful server shutdown.

---

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, Tailwind CSS |
| Routing | React Router |
| API Communication | Axios |
| Charts | Recharts |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens, bcrypt |
| Security | Helmet, CORS, Express Rate Limit |
| Testing | Jest, Supertest, Vitest, React Testing Library |
| Deployment | Vercel, Render, MongoDB Atlas |
| Development Assistance | Code0 |

---

## 🏗️ Application Architecture

IncidentHub follows a client-server architecture with a React frontend communicating with a RESTful Express backend.

```text
                   ┌──────────────────────┐
                   │      React Client    │
                   │   React + Vite       │
                   └──────────┬───────────┘
                              │
                         Axios / HTTP
                              │
                              ▼
                   ┌──────────────────────┐
                   │    Express Server    │
                   │      REST APIs       │
                   └──────────┬───────────┘
                              │
                              ▼
                   ┌──────────────────────┐
                   │   Middleware Layer   │
                   │                      │
                   │ Authentication       │
                   │ Authorization        │
                   │ Validation           │
                   │ Error Handling       │
                   └──────────┬───────────┘
                              │
                              ▼
                   ┌──────────────────────┐
                   │  Business Logic      │
                   │      Services        │
                   └──────────┬───────────┘
                              │
                              ▼
                   ┌──────────────────────┐
                   │   Mongoose Models    │
                   └──────────┬───────────┘
                              │
                              ▼
                   ┌──────────────────────┐
                   │      MongoDB         │
                   └──────────────────────┘
```

### Backend Architecture

The backend uses a layered architecture:

```text
Routes
  ↓
Validators
  ↓
Controllers
  ↓
Services
  ↓
Models
  ↓
MongoDB
```

- **Routes:** Define API endpoints and middleware.
- **Validators:** Validate incoming request data.
- **Controllers:** Handle HTTP requests and responses.
- **Services:** Contain business logic.
- **Models:** Define database schemas and interact with MongoDB.

This separation improves maintainability, testability, and separation of concerns.

### Deployment Architecture

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas

See [`docs/PROJECT_ARCHITECTURE.md`](docs/PROJECT_ARCHITECTURE.md) and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for detailed architecture and deployment documentation.

---

## ⚙️ Setup & Installation

### Prerequisites

Make sure you have the following installed:

- Node.js (20.19+ or 22.12+)
- npm
- MongoDB instance or MongoDB Atlas account
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/V7-Vinay/incidenthub-mern.git
cd incidenthub-mern
```

### 2. Backend Setup

Navigate to the server directory:

```bash
cd server
npm install
```

Create a `.env` file using the example configuration:

```bash
cp .env.example .env
```

Configure the required environment variables:

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=your_mongodb_connection_string
MONGODB_DB_NAME=incidenthub

JWT_SECRET=your_strong_secret_key

CLIENT_URL=http://localhost:5173
TRUST_PROXY=0
```

Use your own MongoDB connection string and a strong JWT secret.

Start the backend:

```bash
npm run dev
```

The backend should now be running at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/v1/health
```

### 3. Frontend Setup

Open another terminal:

```bash
cd client
npm install
```

Create a `.env` file:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

Start the frontend:

```bash
npm run dev
```

The frontend should now be accessible at:

```text
http://localhost:5173
```

---

## ▶️ Running the Application

Start both applications in separate terminals.

**Terminal 1 — Backend**

```bash
cd server
npm run dev
```

**Terminal 2 — Frontend**

```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 🧪 Testing

Backend tests are implemented using Jest and Supertest, and frontend tests use Vitest and React Testing Library.

Run the backend test suite:

```bash
cd server
npm test
```

Run the frontend test suite:

```bash
cd client
npm test
```

Frontend linting:

```bash
cd client
npm run lint
```

Create a production frontend build:

```bash
cd client
npm run build
```

---

## 📸 Screenshots & Demonstration

Key screens from the IncidentHub application:

### Dashboard
![IncidentHub Dashboard](screenshots/dashboard.png)

### Incident Management
![Incident Management](screenshots/incidents.png)

### Project Management
![Project Management](screenshots/projects.png)

### Team Management
![Team Management](screenshots/team.png)

### Architecture Diagram Reference
- [Code0 Architecture Diagram](screenshots/architecture.png)

---

## 🤖 AI-Assisted Development — Code0

Code0 was used as an AI-assisted development tool throughout the development of IncidentHub to improve code quality, strengthen implementation decisions, and identify potential issues early in the development process.

I used Code0 primarily as a development reviewer rather than relying on it to generate entire features. It helped analyze existing code, identify edge cases, suggest improvements to backend architecture and security, and evaluate implementation approaches.

Every suggestion was reviewed in the context of the existing codebase. I independently evaluated the proposed changes, implemented relevant improvements, and verified their correctness through code inspection, automated tests, and application-level testing.

This approach allowed me to use AI effectively while maintaining ownership of the architecture, implementation decisions, and final code.

### Specific Code0 Usage

The following development activities involved Code0:

1. **Database Design & Data Modeling**  
   Reviewed database schema decisions, validation rules, and model-level implementation.

2. **Backend Architecture & Configuration**  
   Evaluated Express application configuration, environment validation, error handling, and server lifecycle management.

3. **Architecture & Code Quality Investigation**  
   Reviewed refresh-token concurrency, database transaction atomicity, project member removal cleanup, deployment configuration, cookie security, CORS, CSRF protection, and rate limiting ([Architecture Diagram](screenshots/architecture.png)).

### Development Documentation

Detailed records of Code0 usage, including the activities performed, prompts, suggestions, implementation decisions, and verification results, are maintained in:

**[`docs/CODE0_USAGE.md`](docs/CODE0_USAGE.md)**

This documentation provides a transparent record of how Code0 contributed to the development process.

---



## 👨‍💻 Author

**Vinay G B**

Computer Science & Engineering

[GitHub Profile](https://github.com/V7-Vinay)

---

## 📄 License

This project is available under the MIT License.