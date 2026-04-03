# Finance Dashboard — Backend API

A role-based finance dashboard backend built with Node.js, Express, and MongoDB. Supports user management, financial record CRUD, analytics endpoints, and role-based access control.

## Tech Stack

| Technology | Purpose |
|-----------|---------|
| Node.js + Express | REST API server |
| MongoDB + Mongoose | Database and ODM |
| JWT + bcrypt | Authentication |
| Zod | Input validation |
| express-rate-limit | Rate limiting |

## Quick Start

### Prerequisites
- Node.js 18+
- MongoDB running locally or a MongoDB Atlas URI

### Setup

```bash
# 1. Go to the backend folder
cd backend

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env with your MongoDB URI if needed

# 4. Start the server
npm run dev
```

Server runs at `http://localhost:5001`

### Running the Frontend

```bash
# From the project root, serve the frontend folder
npx serve frontend -l 3000
```

Open `http://localhost:3000` in your browser.

## How Role-Based Access Works

All users register through the frontend and get the **viewer** role by default. The first admin is created by manually updating the role in the database. After that, the admin can promote other users from the dashboard.

Access is enforced on every API call through middleware:

```
Request --> authenticate (verify JWT) --> authorize (check role) --> controller
```

### Role Permissions

| Feature | Viewer | Analyst | Admin |
|---------|:------:|:-------:|:-----:|
| View summary (income, expenses, balance) | Yes | Yes | Yes |
| View category breakdown | Yes | Yes | Yes |
| View monthly trends | No | Yes | Yes |
| View recent activity | No | Yes | Yes |
| View financial records | No | Yes | Yes |
| Create/Edit/Delete records | No | No | Yes |
| Manage users | No | No | Yes |

## API Endpoints

### Auth
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/auth/register` | Public | Register (default role: viewer) |
| POST | `/api/auth/login` | Public | Login, returns JWT token |
| GET | `/api/auth/me` | Any user | Get current user profile |

### Users (Admin only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | List all users (paginated) |
| GET | `/api/users/:id` | Get a user |
| PATCH | `/api/users/:id` | Update role, status, or name |
| DELETE | `/api/users/:id` | Delete a user |

### Financial Records
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/records` | Admin | Create a record |
| GET | `/api/records` | Analyst, Admin | List records (with filters) |
| GET | `/api/records/:id` | Analyst, Admin | Get single record |
| PATCH | `/api/records/:id` | Admin | Update a record |
| DELETE | `/api/records/:id` | Admin | Delete a record |

**Filters**: `?type=income&category=Salary&startDate=2026-01-01&endDate=2026-03-31&search=project&page=1&limit=20&sort=-date`

### Dashboard / Analytics
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/dashboard/summary` | All users | Total income, expenses, net balance |
| GET | `/api/dashboard/category-breakdown` | All users | Category-wise totals with percentages |
| GET | `/api/dashboard/trends` | Analyst, Admin | Monthly income/expense trends |
| GET | `/api/dashboard/recent` | Analyst, Admin | Recent transactions |

## Project Structure

```
finance-dashboard/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js              # MongoDB connection
│   │   │   └── constants.js       # Roles, categories, transaction types
│   │   ├── models/
│   │   │   ├── User.js            # User schema (bcrypt hashing, toJSON)
│   │   │   └── Transaction.js     # Transaction schema with indexes
│   │   ├── middleware/
│   │   │   ├── authenticate.js    # JWT verification + fresh DB lookup
│   │   │   ├── authorize.js       # Role-based access check
│   │   │   ├── validate.js        # Zod validation wrapper
│   │   │   └── errorHandler.js    # Global error handler
│   │   ├── validators/
│   │   │   ├── auth.validator.js  # Register/login schemas
│   │   │   ├── record.validator.js # Create/update record schemas
│   │   │   └── user.validator.js  # Update user schema
│   │   ├── controllers/
│   │   │   ├── auth.controller.js      # Register, login, getMe
│   │   │   ├── user.controller.js      # User CRUD (admin)
│   │   │   ├── record.controller.js    # Record CRUD with filters
│   │   │   └── dashboard.controller.js # Aggregation-based analytics
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── user.routes.js
│   │   │   ├── record.routes.js
│   │   │   └── dashboard.routes.js
│   │   ├── app.js                 # Express setup + middleware
│   │   └── server.js              # Entry point
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── ARCHITECTURE.md
├── README.md
└── .gitignore
```

## Design Decisions

1. **Fresh role lookup on every request**: Instead of relying solely on the JWT payload, the authenticate middleware fetches the user from the database. This means role changes by an admin take effect immediately without requiring the user to re-login.

2. **MongoDB aggregation for analytics**: Dashboard endpoints use `$group`, `$match`, and `$cond` operators for server-side calculations. This is more efficient than fetching all records and computing in JavaScript.

3. **Category-type validation**: Categories are type-specific (e.g., "Rent" is only valid for expenses). This is enforced in Zod validators with `.refine()` and also checked during updates in the controller.

4. **Self-modification prevention**: Admins cannot change their own role, deactivate themselves, or delete their own account. This prevents accidental lockout.

5. **Global error handler**: Catches Mongoose-specific errors (duplicate key, validation, bad ObjectId) and returns consistent JSON responses instead of stack traces.

## Assumptions

- All financial records are shared across the organization (not per-user isolated)
- `createdBy` is an audit trail field, not a data isolation boundary
- Default role on registration is viewer (least privilege principle)
- Categories are hardcoded enums, not a separate database collection
- No refresh token: single JWT valid for 24 hours
- Rate limit: 100 requests per 15 minutes per IP


## Testing

- For testing you can make your own account and by default you will be redirected to the viewers portal .
- Admin from the admin portal can assign you different roles like admin or analyst.

- For verification you can use the following credentials:
Role | Email | Password
Admin : [test@gmail.com] / test123
Analyst : [ydvvipul2006@gmail.com] / 123456
Viewer : [aman@gmail.com] / aman@2005


