# DESIGN — Multi-Courier Integration Platform

## 1. Architecture

The service exposes one courier-agnostic API. Consumers send `courier_partner` and an internal normalized shipment model. Courier-specific payloads are created only inside the selected adapter.

Pattern: **Strategy + Adapter + Registry**.

- `CourierAdapter` is the strategy contract.
- Each courier adapter translates the internal model to provider-specific requests.
- `CourierRegistry` resolves the adapter by `courier_partner`.
- `OrderService` contains business workflow and does not know provider payload formats.

This directly addresses the assignment requirement that adding a courier should not require controller/route/DTO/business-logic changes.

## 2. Database

`orders`
- internal order ID / business order ID
- courier partner
- courier order ID
- AWB
- current status
- request/response JSON
- timestamps

`tracking_history`
- order reference
- status
- event timestamp
- raw courier payload
- append-only rows

`batches`
- batch ID
- status
- totals
- timestamps

`batch_items`
- batch/order relationship
- processing status
- error details

A unique constraint on `orders.order_id` provides database-level idempotency.

## 3. Bulk processing

The API creates a batch and returns a batch ID immediately. A background task processes orders concurrently with a configurable limit.

Why:
- avoids holding an HTTP connection for 100 courier calls
- supports partial success
- prevents one courier failure from failing the whole batch
- keeps the service responsive

Trade-off:
- in-process background work is not durable across a crash. A production deployment should use a durable queue such as BullMQ/Redis, RabbitMQ or Kafka.

## 4. Error handling

All errors use one shape:

```json
{
  "success": false,
  "error": {
    "code": "NORMALIZED_CODE",
    "message": "Safe client-facing message",
    "fields": [],
    "request_id": "..."
  }
}
```

Provider raw errors are persisted for audit but are not returned directly to API consumers.

## 5. Reliability

Transient HTTP/network failures use exponential backoff. Authentication failures can refresh credentials once and retry.

The design deliberately avoids retrying business/client errors because those are unlikely to succeed without changing the request.

## 6. Scalability

The stateless HTTP layer can scale horizontally. SQL Server is the durable state store. Bulk work should be moved to a durable distributed queue when multiple application instances are deployed.

Caching can be added for courier configuration/auth tokens where appropriate.

## 7. Assumption

The supplied assignment references UrbaneBolt UAT documentation externally, but the provided PDF does not contain the provider's exact endpoint schemas. The UrbaneBolt adapter therefore keeps endpoint paths and credentials configurable and isolates mapping code in one place.
