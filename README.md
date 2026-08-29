# Multi-Courier Integration Platform — Node.js + SQL Server

This project implements the uploaded backend assignment as a runnable Node.js/TypeScript service with Microsoft SQL Server.

## What is included

- Unified courier-agnostic REST API
- UrbaneBolt adapter with configuration-driven endpoints
- MockCourier adapter for fully local execution without external courier credentials
- Strategy/Adapter architecture and courier registry
- SQL Server persistence
- Order idempotency on `order_id`
- Append-only tracking history
- Full courier request/response audit payloads
- Bulk endpoint for up to 100 orders
- Background bulk processing with configurable concurrency
- Retry with exponential backoff for transient courier failures
- One automatic re-authentication/retry path for courier authentication failures
- Normalized error responses
- Request/correlation IDs
- Health endpoint
- Swagger UI (`/api-docs`) and OpenAPI JSON (`/api-docs.json`)
- Postman collection
- SQL schema and initialization script
- Windows `.bat` helper scripts

## Requirements

- Node.js 20+
- npm 10+
- SQL Server 2019/2022 or a compatible SQL Server instance
- SQL Server TCP/IP enabled when connecting over TCP

## 1. Configure SQL Server

Edit `.env` from `.env.example`.

Typical local SQL authentication:

```env
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=courier_platform
DB_USER=sa
DB_PASSWORD=YourPassword
DB_ENCRYPT=false
DB_TRUST_SERVER_CERTIFICATE=true
```

If your SQL Server is a named instance, for example `SQLEXPRESS`, use either:

```env
DB_SERVER=localhost\\SQLEXPRESS
```

or preferably configure a fixed TCP port and use:

```env
DB_SERVER=localhost
DB_PORT=1433
```

### Windows SQL Server checks

Run:

```powershell
Get-Service | Where-Object {$_.Name -like "MSSQL*"}
```

You can also open SQL Server Configuration Manager and ensure SQL Server and TCP/IP are enabled.

## 2. Install

```bash
npm install
```

Windows:

```bat
install.bat
```

## 3. Initialize database

The initialization script connects to the `master` database, creates `courier_platform` if needed, and creates all application tables.

```bash
npm run db:init
```

Windows:

```bat
init-db.bat
```

## 4. Start

Development:

```bash
npm run dev
```

Production:

```bash
npm run build
npm start
```

Windows:

```bat
start.bat
```

The API runs on:

`http://localhost:3000`

Health:

`GET /health`

Swagger UI:

`http://localhost:3000/api-docs`

OpenAPI JSON:

`http://localhost:3000/api-docs.json`

If `API_KEY` is set, use **Authorize** in Swagger UI and enter the key for the `x-api-key` header. Health and the docs routes stay public.

## Local demo mode

MockCourier is enabled by default. This lets you demonstrate the architecture without depending on an external UAT system.

Use:

```json
{
  "courier_partner": "mockcourier",
  "order_id": "ORDER-1001",
  "weight": 1.5,
  "payment_mode": "COD",
  "collectable_value": 500,
  "declared_value": 500,
  "item_description": "Electronics",
  "service_type": "STANDARD",
  "dimensions": {
    "height": 10,
    "length": 15,
    "breadth": 10
  },
  "consignee": {
    "name": "John Doe",
    "address": "123 Main Street",
    "city": "Chennai",
    "state": "Tamil Nadu",
    "pincode": "600001",
    "mobile": "9876543210",
    "email": "john@example.com"
  },
  "shipper": {
    "name": "Acme Corp",
    "address": "456 Industrial Area",
    "city": "Chennai",
    "state": "Tamil Nadu",
    "pincode": "600002",
    "mobile": "9876543211"
  }
}
```

## Swagger UI

Interactive docs are served by the API process:

1. Start the server (`npm run dev`).
2. Open `http://localhost:3000/api-docs`.
3. Use **Try it out** against MockCourier with the sample payload from Local demo mode.

## API

### Create order

`POST /api/v1/orders`

### Track

`GET /api/v1/orders/{order_id}/track`

### Cancel

`POST /api/v1/orders/{order_id}/cancel`

### Bulk

`POST /api/v1/orders/bulk`

The bulk request accepts at most 100 orders and returns a `batch_id` immediately. Processing occurs in the background with a concurrency limit.

### Get bulk status

`GET /api/v1/batches/{batch_id}`

### List supported couriers

`GET /api/v1/couriers`

## Normalized error

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "fields": [
      {
        "field": "order_id",
        "message": "Required"
      }
    ],
    "request_id": "..."
  }
}
```

## Architecture

```text
HTTP Controller
      |
      v
Order Service
      |
      v
Courier Registry
      |
      +---- UrbaneBolt Adapter ----> UrbaneBolt UAT
      |
      +---- MockCourier Adapter ---> Local deterministic simulator
      |
      v
SQL Server Repository
      |
      +---- orders
      +---- tracking_history
      +---- batches
      +---- batch_items
```

The core business service depends on the courier interface rather than a concrete courier. Controllers and DTOs are courier-agnostic.

## Adding a courier

1. Create `src/couriers/<name>/<Name>Courier.ts`.
2. Implement `CourierAdapter`.
3. Map the normalized internal request to the provider payload inside that adapter.
4. Map provider responses/errors back to the normalized model.
5. Register the adapter in `src/couriers/CourierRegistry.ts`.

No controller, route, normalized DTO, database schema, or order-service changes are required.

## Important UrbaneBolt note

The supplied assignment PDF references an external UrbaneBolt UAT API documentation URL, but the PDF itself does not contain the actual authentication/order/track/cancel endpoint schemas. Therefore this project isolates those details in the UrbaneBolt adapter and `.env` configuration instead of hardcoding an undocumented contract.

Before UAT execution, populate:

- `URBANEBOLT_BASE_URL`
- `URBANEBOLT_AUTH_PATH`
- `URBANEBOLT_CREATE_PATH`
- `URBANEBOLT_TRACK_PATH`
- `URBANEBOLT_CANCEL_PATH`
- credentials

If the UAT contract uses different request/response field names, only the adapter transformer needs to be adjusted.

## Design trade-offs

### Background bulk processing

The endpoint returns quickly with a batch ID. This keeps the HTTP request responsive and allows concurrent processing.

For a multi-instance production deployment, replace the in-process background scheduler with Redis/BullMQ, RabbitMQ, Kafka, or another durable queue. The SQL batch/order records remain the source of truth.

### Idempotency

A unique SQL constraint on `(order_id)` prevents duplicate shipments. The service also returns the existing order when the same `order_id` is submitted again.

### Retry

Only transient failures are retried. Client/validation errors are not retried. Authentication errors trigger one re-authentication attempt.

## Test

```bash
npm test
```

## Postman

Import:

`docs/postman_collection.json`

Then execute the create, track, cancel and bulk examples against MockCourier first.

## Security

Do not commit `.env`. Store credentials in a secret manager in production. The application supports an optional API key for consumer authentication.

## Production hardening

For production, additionally use:

- HTTPS/TLS termination
- Redis-backed durable queues
- centralized secrets
- distributed tracing
- structured log aggregation
- rate limiting
- circuit breaker
- webhook signature validation where supported
- database migrations rather than one-shot initialization
- encrypted audit payloads or field-level redaction for sensitive data
