# System Architecture & Design

Visual documentation of how the Finance Dashboard backend is designed and how different components interact.

---

## 1. System Architecture Overview

```mermaid
graph TB
    subgraph Client["Frontend - Browser"]
        UI["HTML/CSS/JS UI"]
    end

    subgraph Server["Backend - Node.js + Express"]
        MW["Middleware Layer"]
        Routes["Route Layer"]
        Controllers["Controller Layer"]
        Models["Model Layer"]
    end

    subgraph Database["MongoDB Atlas"]
        Users["Users Collection"]
        Transactions["Transactions Collection"]
    end

    UI -->|"HTTP Requests + JWT Token"| MW
    MW -->|"Validated Request"| Routes
    Routes -->|"Route Matched"| Controllers
    Controllers -->|"Mongoose Queries"| Models
    Models -->|"Read/Write"| Users
    Models -->|"Read/Write"| Transactions
    Controllers -->|"JSON Response"| UI
```

---

## 2. Role Hierarchy & Permissions

```mermaid
graph TD
    Admin["ADMIN - Full Access"]
    Analyst["ANALYST - Read Access"]
    Viewer["VIEWER - Summary Only"]

    Admin -->|"inherits all"| Analyst
    Analyst -->|"inherits all"| Viewer

    subgraph AdminPowers["Admin Powers"]
        A1["Create Records"]
        A2["Edit Records"]
        A3["Delete Records"]
        A4["Manage Users"]
        A5["Change Roles"]
        A6["Activate/Deactivate Users"]
    end

    subgraph AnalystPowers["Analyst Powers"]
        B1["View All Records"]
        B2["Filter Records"]
        B3["View Monthly Trends"]
        B4["View Recent Activity"]
    end

    subgraph ViewerPowers["Viewer Powers"]
        C1["View Total Income"]
        C2["View Total Expenses"]
        C3["View Net Balance"]
        C4["View Category Breakdown"]
    end

    Admin --- AdminPowers
    Analyst --- AnalystPowers
    Viewer --- ViewerPowers
```

---

## 3. Authentication & Authorization Flow

```mermaid
sequenceDiagram
    actor User
    participant Frontend
    participant Auth MW as authenticate.js
    participant Role MW as authorize.js
    participant Validate MW as validate.js
    participant Controller
    participant MongoDB

    Note over User,MongoDB: REGISTRATION FLOW
    User->>Frontend: Fill name, email, password
    Frontend->>Controller: POST /api/auth/register
    Controller->>MongoDB: Check if email exists
    MongoDB-->>Controller: No duplicate found
    Controller->>MongoDB: Save user (password hashed with bcrypt)
    MongoDB-->>Controller: User created (role = "viewer")
    Controller-->>Frontend: 201 "User registered"

    Note over User,MongoDB: LOGIN FLOW
    User->>Frontend: Enter email + password
    Frontend->>Controller: POST /api/auth/login
    Controller->>MongoDB: Find user by email
    MongoDB-->>Controller: User found
    Controller->>Controller: bcrypt.compare(password)
    Controller->>Controller: Generate JWT with userId and role
    Controller-->>Frontend: 200 with token and user
    Frontend->>Frontend: Store token in localStorage

    Note over User,MongoDB: PROTECTED API CALL
    User->>Frontend: Click "Records" tab
    Frontend->>Auth MW: GET /api/records (Bearer token)
    Auth MW->>Auth MW: Verify JWT signature
    Auth MW->>MongoDB: Fetch fresh user data (role, isActive)
    MongoDB-->>Auth MW: User with role analyst, isActive true
    Auth MW->>Role MW: req.user attached
    Role MW->>Role MW: Is analyst in allowed roles?
    Role MW-->>Controller: Allowed
    Controller->>MongoDB: Query transactions
    MongoDB-->>Controller: Records data
    Controller-->>Frontend: 200 with records

    Note over User,MongoDB: BLOCKED API CALL - Viewer tries to access records
    User->>Frontend: Click "Records" if somehow visible
    Frontend->>Auth MW: GET /api/records (Bearer token)
    Auth MW->>MongoDB: Fetch user data
    MongoDB-->>Auth MW: User with role viewer
    Auth MW->>Role MW: req.user attached
    Role MW->>Role MW: Is viewer in allowed roles?
    Role MW-->>Frontend: 403 Access denied
```

---

## 4. Data Models

```mermaid
erDiagram
    USER {
        ObjectId _id PK
        String name "required, 2-50 chars"
        String email "required, unique, lowercase"
        String password "required, bcrypt hashed"
        String role "viewer or analyst or admin"
        Boolean isActive "default: true"
        Date createdAt "auto"
        Date updatedAt "auto"
    }

    TRANSACTION {
        ObjectId _id PK
        String type "income or expense"
        Number amount "required, greater than 0"
        String category "type-specific enum"
        String description "optional, max 500"
        Date date "required"
        ObjectId createdBy FK "ref: User"
        Date createdAt "auto"
        Date updatedAt "auto"
    }

    USER ||--o{ TRANSACTION : "creates"
```

---

> These diagrams can be rendered on GitHub, GitLab, or any Markdown viewer that supports Mermaid syntax.
