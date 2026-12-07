# Covoiturini

Tunisia-focused carpooling application built with HTML5, CSS3, vanilla JavaScript, PHP/PDO, and MySQL.

## XAMPP setup

1. Install and start **Apache** and **MySQL** in XAMPP.
2. Copy this folder to:
   `C:\xampp\htdocs\covoiturini`
3. Open phpMyAdmin at `http://localhost/phpmyadmin`.
4. Import [`sql/covoiturini.sql`](sql/covoiturini.sql).
5. Open:
   `http://localhost/covoiturini/index.html`

The default database connection is:

- Host: `127.0.0.1`
- Database: `covoiturini`
- User: `root`
- Password: empty

To override it, set `COVOITURINI_DB_HOST`, `COVOITURINI_DB_NAME`, `COVOITURINI_DB_USER`, and `COVOITURINI_DB_PASSWORD` in the PHP/Apache environment.

## Demo account

The SQL seed creates demo users. Their password is:

`password`

## Test scenarios

1. Register a new account from `register.html`.
2. Log in using the new account or a seeded demo account.
3. Publish a ride using Tunisian cities and a future date.
4. Confirm the new ride appears in the profile.
5. Search for a route such as `Manouba` to `Ariana`.
6. Open a result to view its live ride details.
7. Toggle light/dark mode and FR/AR/EN language modes.
8. Delete a ride from your profile with the confirmation dialog.
9. Verify dark mode, RTL Arabic mode, and mobile navigation.

### Booking acceptance matrix

The runnable integration tests in `tests/` use the local `covoiturini` database and an HTTP server. Apply [`sql/002_bookings.sql`](sql/002_bookings.sql), start Apache and MySQL, then run each test from PowerShell:

```powershell
$env:COVOITURINI_TEST_ENABLE = "1"
$env:COVOITURINI_TEST_BASE_URL = "http://localhost/Covoiturini"
& "C:\xampp\php\php.exe" tests\booking-request-race.php
& "C:\xampp\php\php.exe" tests\booking-double-accept-race.php
& "C:\xampp\php\php.exe" tests\booking-full-journey.php
Remove-Item Env:\COVOITURINI_TEST_ENABLE
Remove-Item Env:\COVOITURINI_TEST_BASE_URL
```

Tests create uniquely named accounts and rides, then delete them during teardown. They refuse non-local HTTP/database hosts and require the explicit `COVOITURINI_TEST_ENABLE=1` opt-in.

| Test | Expected result |
|---|---|
| Two simultaneous requests from one passenger | One `201`, one `409 booking_already_active`; one pending booking; seats unchanged |
| Two driver sessions accept different passengers for the last seat | One `200`, one `409`; exactly one accepted booking; ride is full with zero seats |
| Request → driver review → accept → passenger read-back → cancel | Pending and accepted states persist; cancellation restores the seat and reopens the ride |
| Authentication, CSRF, and ownership checks | Anonymous `401`, missing CSRF `419`, passenger attempting driver action `403` |

## Deployment guide

1. Export `sql/covoiturini.sql` or upload it through your hosting phpMyAdmin.
2. Upload the complete project folder via FTP/SFTP to the PHP web root.
3. Create the database and a restricted database account; do not use `root` on public hosting.
4. Set the four `COVOITURINI_DB_*` environment variables if your PHP host supports them. Otherwise update `php/db.php` only for your deployment credentials.
5. Enable HTTPS and force redirects to HTTPS.
6. Public Leaflet, Nominatim, and OSRM services are suitable for demos and light use. Respect their usage policies.

## API endpoints

All PHP endpoints return JSON. Mutating requests use the session CSRF token from `php/csrf.php`.

- `csrf.php`
- `register.php`
- `login.php`
- `logout.php`
- `profile.php`
- `add_ride.php`
- `get_rides.php`
- `get_ride.php`
- `search_rides.php`
- `delete_ride.php`
- `request_booking.php`
- `respond_booking.php`
- `cancel_booking.php`
- `my_bookings.php`
- `ride_requests.php`
- `notifications_count.php`

### Example requests

Fetch public rides:

```http
GET /Covoiturini/php/get_rides.php?limit=50&offset=0
```

Example response:

```json
{"ok":true,"rides":[{"id":1,"title":"Tous les matins vers Ariana","start_name":"Manouba","end_name":"Ariana","ride_date":"2026-12-01","ride_time":"08:00:00","seats_left":2,"price":"3.00","route_points":[]}]}
```

Search a directed route:

```http
GET /Covoiturini/php/search_rides.php?from_lat=36.808056&from_lng=10.097222&to_lat=36.866536&to_lng=10.164724&seats=1&max_price=30
```

Example response:

```json
{"ok":true,"rides":[{"id":1,"match_type":"starts_here","nearest_departure_order":1,"nearest_destination_order":3,"route_points":[{"point_order":1,"lat":"36.808056","lng":"10.097222"}]}],"radius_km":3}
```

Mutating requests require a CSRF token:

```http
GET /Covoiturini/php/csrf.php
POST /Covoiturini/php/logout.php
Content-Type: application/json

{"csrf_token":"<token>"}
```

Protected endpoints return `401` for unauthenticated requests. CSRF failures return `419`; invalid input returns `422`; missing rides return `404`; owner mismatches return `403`.

### Booking API flow

First fetch a CSRF token and log in; the login response returns the token to use for subsequent mutations:

```http
GET /Covoiturini/php/csrf.php
POST /Covoiturini/php/login.php
Content-Type: application/json

{"identifier":"passenger@example.tn","password":"<password>","csrf_token":"<csrf-token>"}
```

Create a passenger request:

```http
POST /Covoiturini/php/request_booking.php
Content-Type: application/json

{"ride_id":42,"seats":1,"message":"I can meet near the station","csrf_token":"<csrf-token>"}
```

The request returns `201` with a pending booking. The driver reads requests with `GET /Covoiturini/php/ride_requests.php?ride_id=42`, then accepts or rejects using `POST /Covoiturini/php/respond_booking.php` with `{"booking_id":<id>,"action":"accept","csrf_token":"<csrf-token>"}`. Passengers read their status from `GET /Covoiturini/php/my_bookings.php`; either the passenger may cancel a pending request, or the passenger/driver may cancel an accepted booking, using `POST /Covoiturini/php/cancel_booking.php`. Accepted cancellation restores the seats.

```mermaid
sequenceDiagram
    actor Passenger
    actor Driver
    participant API
    participant DB
    Passenger->>API: POST request_booking
    API->>DB: Lock ride; insert pending booking
    DB-->>API: Commit without changing seats
    API-->>Passenger: 201 pending
    Driver->>API: GET ride_requests
    Driver->>API: POST respond_booking (accept/reject)
    API->>DB: Lock ride and booking; update status and seats
    DB-->>API: Commit atomically
    API-->>Driver: Updated booking and ride
    Passenger->>API: GET my_bookings
    Passenger->>API: POST cancel_booking (optional)
    API->>DB: Cancel booking; restore accepted seats
```

## Verification performed

- Registration, login, logout, protected profile, and CSRF flows were tested against MySQL.
- Manouba→Ariana returned the matching ride; the reverse search returned no ride.
- A valid ride publication created the ride and 35 route points.
- Duplicate publication returned the existing ride ID.
- Logged-out publication returned `401`.
- Past dates and malformed/short route data returned `422`.
- The live publish map was verified in Chromium at 1920, 1440, 1024, 768 and 390 px.
