# Hostel Management API (Spring Boot)

Java/Spring Boot replacement for the Python FastAPI backend. Same REST API paths on port **8000** — the React frontend works without changes.

## Requirements

- Java 17+
- Maven 3.9+
- MySQL 8 (`hostel_db` from `database/schema.sql`)

## Configuration

Set environment variables or edit `src/main/resources/application.properties`:

| Variable | Default |
|----------|---------|
| `DB_HOST` | localhost |
| `DB_PORT` | 3306 |
| `DB_USER` | root |
| `DB_PASSWORD` | (empty) |
| `DB_NAME` | hostel_db |

Copy `.env.example` values into your shell before running.

## Run

```powershell
cd backend-spring
$env:DB_PASSWORD="your_mysql_password"
mvn spring-boot:run
```

API: http://localhost:8000  
Health: http://localhost:8000/health

## Build JAR

```powershell
mvn clean package -DskipTests
java -jar target/hostel-management-1.0.0.jar
```

## Project layout

```
src/main/java/com/hostel/management/
├── controller/     # REST endpoints (/api/*)
├── entity/         # JPA entities
├── repository/     # Spring Data JPA
├── service/        # Business logic
├── dto/            # Request/response objects
├── config/         # CORS
└── exception/      # Error handling
```

## Legacy Python backend

The original FastAPI code remains in `../backend/` (if present). Use **only one** backend at a time on port 8000.
