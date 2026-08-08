# Hostel Management System

A full-stack application for managing hostel operations: student records, room allocation, mess attendance and billing, fee collection, and administrative reports.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Expected Outcomes](#expected-outcomes)
3. [Tech Stack](#tech-stack)
4. [System Architecture](#system-architecture)
5. [Modules](#modules)
6. [Project Structure](#project-structure)
7. [Database Design](#database-design)
8. [API Overview](#api-overview)
9. [Hardware & Software Requirements](#hardware--software-requirements)
10. [Development Methodology](#development-methodology)
11. [Quick Start](#quick-start)
12. [Documentation](#documentation)
13. [References](#references)

---

## System Overview

The system stores **student** and **hostel** data in a **MySQL** database. A **Spring Boot (Java)** REST API exposes all business logic. A **React** web frontend lets users add, update, delete, and view records through a browser.

Key capabilities:

- Automated mess bill calculation based on attendance
- Payment history and receipt generation
- Room availability and allocation tracking
- Summary reports for students, occupancy, and payments

---

## Expected Outcomes

| Outcome | Description |
|---------|-------------|
| Automated management | Hostel and mess workflows handled by software instead of spreadsheets |
| Reduced manual errors | Centralized data entry and validation |
| Accurate billing | Mess bills computed from attendance records |
| Easy data access | Quick lookup of students, rooms, and payments |
| Time savings | Reports generated from live database queries |

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend | React 18, Vite, React Router, Axios | User interface (SPA) |
| Backend | Java 17+, Spring Boot 3, Spring Data JPA | REST API and business logic |
| Database | MySQL 8.x | Persistent storage |
| DB Driver | MySQL Connector/J | Java ↔ MySQL connection |
| Dev tools | VS Code, Maven, Git, MySQL Workbench (optional) | Development and DB administration |
| Legacy | Python FastAPI (`backend/`) | Archived alternative backend |

**Default ports**

| Service | URL |
|---------|-----|
| Frontend (landing) | http://localhost:5173 |
| Dashboard | http://localhost:5173/students |
| Backend API | http://localhost:8000 |
| API health check | http://localhost:8000/health |
| MySQL | localhost:3306 |

---

## System Architecture

```
┌─────────────────┐     HTTP (JSON)      ┌─────────────────┐     SQL          ┌─────────────┐
│  React Frontend │  ──────────────────► │ Spring Boot API  │  ──────────────► │   MySQL     │
│  localhost:5173 │  ◄────────────────── │  localhost:8000  │  ◄────────────── │  hostel_db  │
└─────────────────┘                      └─────────────────┘                  └─────────────┘
```

**Data flow**

1. User interacts with React pages (Students, Rooms, Mess, Fees, Reports).
2. Frontend sends HTTP requests to `/api/*` (proxied to the backend in development).
3. Backend validates input, runs business logic (e.g. mess billing), and queries MySQL via SQLAlchemy.
4. JSON responses are rendered in the UI.

**Security note:** Database credentials exist only in `backend/.env`. The browser never connects to MySQL directly.

---

## Modules

### 1. Student Management

- Add new student details (roll number, name, email, phone, course)
- Update and delete records
- View student list and individual records

**Frontend:** `frontend/src/pages/Students/StudentsPage.jsx`  
**Backend:** `backend-spring/.../StudentController.java`

### 2. Room Allocation

- Add rooms with block, capacity, and status
- Assign rooms to students
- Check available rooms
- View allocation history

**Frontend:** `frontend/src/pages/Rooms/RoomsPage.jsx`  
**Backend:** `backend-spring/.../RoomController.java`

### 3. Mess Management

- Record daily meal attendance (breakfast, lunch, dinner)
- View meal plans
- Calculate monthly mess bill (meals × per-meal rate)
- Generate mess fee records in the fee module

**Frontend:** `frontend/src/pages/Mess/MessPage.jsx`  
**Backend:** `backend-spring/.../MessController.java`, `MessBillingService.java`

### 4. Fee Management

- Create hostel, mess, or other fee records
- Record payments with auto-generated receipt numbers
- Track pending, partial, and paid status

**Frontend:** `frontend/src/pages/Fees/FeesPage.jsx`  
**Backend:** `backend-spring/.../FeeController.java`

### 5. Report Module

- Student summary report
- Room occupancy report
- Payment and billing report

**Frontend:** `frontend/src/pages/Reports/ReportsPage.jsx`  
**Backend:** `backend-spring/.../ReportController.java`

---

## Project Structure

```
hostel-management-system/
├── README.md                    # Project overview (this file)
├── SETUP_AND_RUN.md             # Step-by-step: connect DB + backend + frontend
├── .gitignore
│
├── database/
│   ├── schema.sql               # CREATE DATABASE and tables
│   └── seed.sql                 # Sample rooms, students, meal plans
│
├── backend-spring/              # Spring Boot API (primary backend)
│   ├── pom.xml
│   ├── src/main/java/com/hostel/management/
│   │   ├── controller/          # REST endpoints
│   │   ├── entity/              # JPA entities
│   │   ├── repository/          # Spring Data JPA
│   │   └── service/             # Business logic
│   └── src/main/resources/application.properties
│
├── backend/                     # Legacy Python FastAPI (optional)
│
└── frontend/
    ├── src/
    │   ├── api/client.js        # Axios API functions
    │   ├── pages/               # One folder per module
    │   ├── App.jsx              # Layout and routing
    │   └── main.jsx
    ├── package.json
    ├── vite.config.js           # Dev server + /api proxy to backend
    └── .env.example
```

---

## Database Design

Database name: **`hostel_db`**

| Table | Purpose |
|-------|---------|
| `students` | Student master data |
| `rooms` | Room inventory and status (`available`, `occupied`, `maintenance`) |
| `room_allocations` | Student ↔ room assignments with dates |
| `meal_plans` | Monthly and per-meal rates |
| `mess_attendance` | Daily meal attendance per student |
| `fee_records` | Hostel, mess, and other fees |
| `payments` | Payment transactions and receipt numbers |

Scripts:

- `database/schema.sql` — creates database and all tables
- `database/seed.sql` — optional sample data for testing

---

## API Overview

Base URL: `http://localhost:8000/api`

| Module | Method | Endpoint | Description |
|--------|--------|----------|-------------|
| Students | GET | `/students` | List all students |
| Students | POST | `/students` | Create student |
| Students | PUT | `/students/{id}` | Update student |
| Students | DELETE | `/students/{id}` | Delete student |
| Rooms | GET | `/rooms` | List all rooms |
| Rooms | GET | `/rooms/available` | Available rooms only |
| Rooms | POST | `/rooms` | Add room |
| Rooms | POST | `/rooms/assign` | Assign room to student |
| Rooms | GET | `/rooms/allocations` | List allocations |
| Mess | POST | `/mess/attendance` | Record attendance |
| Mess | GET | `/mess/attendance` | List attendance |
| Mess | GET | `/mess/bill/{student_id}/{month_year}` | Calculate bill (e.g. `2025-05`) |
| Mess | POST | `/mess/bill/{student_id}/{month_year}/generate` | Create fee record from bill |
| Fees | GET | `/fees` | List fee records |
| Fees | POST | `/fees` | Create fee |
| Fees | POST | `/fees/payments` | Record payment |
| Fees | GET | `/fees/payments` | List payments |
| Fees | GET | `/fees/receipts/{payment_id}` | Get receipt |
| Reports | GET | `/reports/students` | Student report |
| Reports | GET | `/reports/occupancy` | Room occupancy |
| Reports | GET | `/reports/payments` | Payment summary |

Health check: `GET http://localhost:8000/health`

---

## Hardware & Software Requirements

| Category | Requirements |
|----------|----------------|
| Processor | Intel i5 or equivalent |
| RAM | Minimum 8 GB |
| Operating System | Windows 10/11 |
| IDE | VS Code (or Python IDLE) |
| Runtime | Python 3.10+, Node.js 18+ |
| Database | MySQL 8.x (standalone or XAMPP) |
| Tools | Git, MySQL Workbench or CLI, Postman (optional) |

---

## Development Methodology

**Model:** Agile

| Phase | Activities |
|-------|------------|
| Requirement Analysis | Module features (students, rooms, mess, fees, reports) |
| System Design | Three-tier architecture (React → API → MySQL) |
| Database Design | Normalized tables with foreign keys |
| Application Development | Sprint-wise module delivery |
| Testing & Validation | API testing via Swagger, UI manual testing |

**Suggested sprint order:** Students → Rooms → Mess → Fees → Reports

---

## Quick Start

For full step-by-step instructions (MySQL setup, `.env` configuration, starting all services, and troubleshooting), see:

**[SETUP_AND_RUN.md](./SETUP_AND_RUN.md)**

**Minimal run order**

1. Import `database/schema.sql` and `database/seed.sql` into MySQL
2. Configure DB credentials and run `mvn spring-boot:run` in `backend-spring/`
3. Run `npm run dev` in `frontend/`
4. Open http://localhost:5173

---

## Documentation

| File | Contents |
|------|----------|
| [README.md](./README.md) | Project overview, architecture, modules, API reference |
| [SETUP_AND_RUN.md](./SETUP_AND_RUN.md) | Connect and run database, backend, and frontend together |

---

## References

- [Spring Boot Documentation](https://docs.spring.io/spring-boot/docs/current/reference/html/)
- [Spring Data JPA](https://docs.spring.io/spring-data/jpa/docs/current/reference/html/)
- [React Documentation](https://react.dev/)
- [MySQL Documentation](https://dev.mysql.com/doc/)
- [SQLAlchemy Documentation](https://docs.sqlalchemy.org/)
- DBMS concepts and web/desktop application development resources

---

## License

Academic / project use. Update this section if you add a formal license.
