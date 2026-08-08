# Setup and Run Guide

This guide explains how to **connect and run** the three parts of the Hostel Management System together:

1. **MySQL database** (data storage)
2. **Spring Boot backend** (REST API)
3. **React frontend** (web UI)

Follow the steps in order. Each step depends on the previous one.

---

## Table of Contents

1. [How the three parts connect](#how-the-three-parts-connect)
2. [Prerequisites checklist](#prerequisites-checklist)
3. [Step 1 — Install and start MySQL](#step-1--install-and-start-mysql)
4. [Step 2 — Create the database](#step-2--create-the-database)
5. [Step 3 — Configure and run the backend](#step-3--configure-and-run-the-backend)
6. [Step 4 — Configure and run the frontend](#step-4--configure-and-run-the-frontend)
7. [Step 5 — Verify everything works](#step-5--verify-everything-works)
8. [Daily development workflow](#daily-development-workflow)
9. [Troubleshooting](#troubleshooting)
10. [Environment variable reference](#environment-variable-reference)

---

## How the three parts connect

```
  YOU (Browser)
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│  FRONTEND — React + Vite                                 │
│  http://localhost:5173                                   │
│  • Sends requests to /api/students, /api/rooms, etc.      │
│  • Vite proxies /api → http://localhost:8000             │
└────────────────────────────┬─────────────────────────────┘
                             │ HTTP JSON
                             ▼
┌──────────────────────────────────────────────────────────┐
│  BACKEND — Spring Boot + JPA + MySQL                     │
│  http://localhost:8000                                   │
│  • Reads DB_HOST, DB_USER, DB_PASSWORD from env/yml     │
│  • JDBC: jdbc:mysql://host:3306/hostel_db               │
└────────────────────────────┬─────────────────────────────┘
                             │ SQL
                             ▼
┌──────────────────────────────────────────────────────────┐
│  DATABASE — MySQL                                          │
│  localhost:3306 / database: hostel_db                      │
│  • Tables created by database/schema.sql                   │
└──────────────────────────────────────────────────────────┘
```

**Important:** The frontend never talks to MySQL directly. Only the backend does, via `backend-spring` configuration.

---

## Prerequisites checklist

Before starting, confirm you have:

| Tool | Check command | Minimum version |
|------|---------------|-----------------|
| Java | `java -version` | 17+ |
| Maven | `mvn -version` | 3.9+ |
| Node.js | `node --version` | 18+ |
| npm | `npm --version` | 9+ |
| MySQL | MySQL service running or XAMPP started | 8.x |

**Project path (adjust if yours differs):**

```
C:\Users\DARSHAN_N\Projects\hostel-management-system
```

---

## Step 1 — Install and start MySQL

### Option A: Standalone MySQL

1. Install [MySQL Community Server](https://dev.mysql.com/downloads/mysql/) if not already installed.
2. Start the MySQL service:
   - **Windows:** Services app → **MySQL80** → Start  
   - Or from an admin terminal: `net start MySQL80`

### Option B: XAMPP

1. Open **XAMPP Control Panel**
2. Click **Start** next to **MySQL**
3. Default port is **3306**

### Verify MySQL is running

```powershell
mysql -u root -p -e "SELECT 1;"
```

Enter your MySQL root password when prompted. If you see a result table with `1`, MySQL is ready.

---

## Step 2 — Create the database

Open PowerShell and go to the project root:

```powershell
cd C:\Users\DARSHAN_N\Projects\hostel-management-system
```

### Method 1 — Command line (recommended)

```powershell
mysql -u root -p < database\schema.sql
mysql -u root -p < database\seed.sql
```

Enter your MySQL password when prompted.

### Method 2 — MySQL Workbench

1. Open MySQL Workbench and connect as `root`
2. **File → Open SQL Script** → select `database\schema.sql` → execute (⚡)
3. Repeat for `database\seed.sql`

### What this creates

| Item | Value |
|------|-------|
| Database name | `hostel_db` |
| Sample tables | students, rooms, meal_plans, etc. |
| Sample data | 2 students, 3 rooms, 2 meal plans (from seed.sql) |

### Verify tables exist

```powershell
mysql -u root -p -e "USE hostel_db; SHOW TABLES;"
```

You should see: `students`, `rooms`, `room_allocations`, `meal_plans`, `mess_attendance`, `fee_records`, `payments`.

---

## Step 3 — Configure and run the backend (Spring Boot)

### 3.1 Set database credentials

Configure MySQL via environment variables (recommended):

```powershell
cd C:\Users\DARSHAN_N\Projects\hostel-management-system\backend-spring
$env:DB_HOST="localhost"
$env:DB_PORT="3306"
$env:DB_USER="root"
$env:DB_PASSWORD="YOUR_ACTUAL_MYSQL_PASSWORD"
$env:DB_NAME="hostel_db"
```

Or edit `backend-spring\src\main\resources\application.properties`.

| Variable | Must match |
|----------|------------|
| `DB_HOST` | MySQL host (usually `localhost`) |
| `DB_PORT` | MySQL port (usually `3306`) |
| `DB_USER` | MySQL username you use to log in |
| `DB_PASSWORD` | Same password you used in Step 2 |
| `DB_NAME` | `hostel_db` (from schema.sql) |

### 3.2 Install Java and Maven (first time only)

- **Java 17+**: https://adoptium.net/
- **Maven 3.9+**: https://maven.apache.org/download.cgi

Verify:

```powershell
java -version
mvn -version
```

### 3.3 Start the Spring Boot server

```powershell
cd C:\Users\DARSHAN_N\Projects\hostel-management-system\backend-spring
mvn spring-boot:run
```

**Success looks like:**

```
Started HostelManagementApplication in X seconds
Tomcat started on port 8000
```

Keep this terminal open.

> **Note:** Stop any old Python backend on port 8000 before starting Spring Boot.

### 3.4 Test backend ↔ database connection

Open a **new** PowerShell window:

```powershell
curl http://localhost:8000/health
```

Expected: `{"status":"ok"}`

```powershell
curl http://localhost:8000/api/students
```

Expected: JSON array (may include sample students from seed.sql).

If you get a database connection error, see [Troubleshooting](#troubleshooting).

---

## Step 4 — Configure and run the frontend

Open a **new** PowerShell window (keep the backend running).

### 4.1 Install dependencies (first time only)

```powershell
cd C:\Users\DARSHAN_N\Projects\hostel-management-system\frontend
npm install
```

### 4.2 Optional environment file

For development, the Vite proxy handles API calls automatically. You can still create `.env`:

```powershell
copy .env.example .env
```

Default content:

```env
VITE_API_URL=http://localhost:8000/api
```

With the proxy in `vite.config.js`, the app uses `/api` on the same origin during `npm run dev`, which forwards to the backend.

### 4.3 Start the frontend

```powershell
cd C:\Users\DARSHAN_N\Projects\hostel-management-system\frontend
npm run dev
```

**Success looks like:**

```
VITE v6.x.x  ready in xxx ms
➜  Local:   http://localhost:5173/
```

Keep this terminal open.

### 4.4 How frontend connects to backend

| Setting | File | Value |
|---------|------|-------|
| API base URL | `frontend/src/api/client.js` | `import.meta.env.VITE_API_URL` or `/api` |
| Dev proxy | `frontend/vite.config.js` | `/api` → `http://localhost:8000` |
| CORS | `backend-spring/.../CorsConfig.java` | Allows `http://localhost:5173` |

**Example request path:**

```
Browser:  GET http://localhost:5173/api/students
    ↓ (Vite proxy)
Backend:  GET http://localhost:8000/api/students
    ↓ (SQLAlchemy)
MySQL:    SELECT * FROM students;
```

---

## Step 5 — Verify everything works

Run these checks in order:

| # | Check | How | Expected |
|---|-------|-----|----------|
| 1 | MySQL | `mysql -u root -p -e "USE hostel_db; SELECT COUNT(*) FROM students;"` | Count ≥ 0 |
| 2 | Backend health | Open http://localhost:8000/health | `{"status":"ok"}` |
| 3 | Backend + DB | Open http://localhost:8000/api/students | JSON list |
| 4 | Frontend | Open http://localhost:5173 | Animated landing page loads |
| 5 | Full stack | Click **Enter Dashboard** → Students page loads data | No red error message |

### End-to-end test (optional)

1. Open http://localhost:5173
2. Go to **Students** → add a test student
3. Go to **Rooms** → assign a room to that student
4. Go to **Mess** → record attendance → calculate bill
5. Go to **Fees** → create fee → record payment
6. Go to **Reports** → confirm counts update

---

## Daily development workflow

You need **three terminals** (or two if MySQL runs as a Windows service):

| Order | Terminal | Command | URL |
|-------|----------|---------|-----|
| 1 | — | Ensure MySQL service is running | :3306 |
| 2 | Backend | `cd backend-spring` → `mvn spring-boot:run` | :8000 |
| 3 | Frontend | `cd frontend` → `npm run dev` | :5173 |

Then open **http://localhost:5173** in your browser.

**Stop servers:** Press `Ctrl+C` in each terminal.

---

## Troubleshooting

### `Access denied for user 'root'@'localhost'`

- Wrong password in environment variables or `application.properties`
- Fix `DB_PASSWORD` to match your MySQL root password
- Restart Spring Boot after changing credentials

### `Can't connect to MySQL server on 'localhost'`

- MySQL service is not running (start MySQL80 or XAMPP MySQL)
- Wrong `DB_HOST` or `DB_PORT` in `.env`

### `Unknown database 'hostel_db'`

- You skipped Step 2
- Run `database\schema.sql` again

### Frontend shows "Failed to load students"

- Backend is not running → start `mvn spring-boot:run` in `backend-spring/`
- Backend crashed on startup → check terminal for Java/MySQL errors
- Test directly: http://localhost:8000/api/students

### CORS error in browser console

- Use `npm run dev` (not opening `index.html` directly)
- Ensure backend allows `http://localhost:5173` (configured in `CorsConfig.java`)
- Or set `VITE_API_URL=http://localhost:8000/api` in `frontend/.env`

### Port 8000 or 5173 already in use

```powershell
# Find process on port 8000
netstat -ano | findstr :8000

# Kill by PID (replace 12345 with actual PID)
taskkill /PID 12345 /F
```

Or change frontend port in `vite.config.js` (`server.port`).

### `mvn` is not recognized

Install Maven and add it to your system `PATH`, then reopen PowerShell.

### Java version errors

Spring Boot 3 requires **Java 17+**. Run `java -version` to confirm.

### Mess attendance "already recorded"

- Same student + date + meal type can only be entered once (database unique constraint)
- Use a different date or meal type

---

## Environment variable reference

### Backend (`backend-spring` environment / `application.properties`)

| Variable | Example | Description |
|----------|---------|-------------|
| `DB_HOST` | `localhost` | MySQL server hostname |
| `DB_PORT` | `3306` | MySQL port |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | `mypassword` | MySQL password |
| `DB_NAME` | `hostel_db` | Database name from schema.sql |

**Generated connection string (internal):**

```
jdbc:mysql://DB_HOST:DB_PORT/DB_NAME
```

### Frontend (`frontend/.env`)

| Variable | Example | Description |
|----------|---------|-------------|
| `VITE_API_URL` | `http://localhost:8000/api` | API base URL (optional in dev; proxy uses `/api`) |

---

## Connection diagram (summary)

```
┌─────────────┐   .env (DB_*)    ┌─────────────┐   schema.sql   ┌─────────────┐
│ backend-spring│ ◄────────────── │  JDBC       │ ◄────────────── │   MySQL     │
│  application.properties       │  driver     │                 │  hostel_db  │
└──────┬──────┘                  └─────────────┘                 └─────────────┘
       │
       │  CORS + REST /api/*
       ▼
┌─────────────┐   vite proxy     ┌─────────────┐
│  frontend   │ ───────────────► │  backend    │
│  :5173      │   /api → :8000   │  :8000      │
└─────────────┘                  └─────────────┘
```

---

## Related documentation

- [README.md](./README.md) — Full project overview, modules, API list, architecture

---

## Quick command cheat sheet

```powershell
# 1. Database (once)
cd C:\Users\DARSHAN_N\Projects\hostel-management-system
mysql -u root -p < database\schema.sql
mysql -u root -p < database\seed.sql

# 2. Backend (every session)
cd backend-spring
$env:DB_PASSWORD="your_mysql_password"
mvn spring-boot:run

# 3. Frontend (every session)
cd frontend
npm install   # first time only
npm run dev

# 4. Open app
# Browser → http://localhost:5173
```
