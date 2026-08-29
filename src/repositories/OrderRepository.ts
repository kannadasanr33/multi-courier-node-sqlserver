import sql from 'mssql';
import { getPool } from '../db';
import { NormalizedOrderRequest, ShipmentStatus } from '../types';

export class OrderRepository {
  async findByOrderId(orderId: string) {
    const pool = await getPool();
    const r = await pool.request().input('order_id', sql.NVarChar(100), orderId)
      .query(`SELECT TOP 1 * FROM dbo.orders WHERE order_id=@order_id`);
    return r.recordset[0] ?? null;
  }

  async create(input: NormalizedOrderRequest) {
    const pool = await getPool();
    const r = await pool.request()
      .input('order_id', sql.NVarChar(100), input.order_id)
      .input('courier_partner', sql.VarChar(50), input.courier_partner)
      .input('status', sql.VarChar(30), 'CREATED')
      .input('request_payload', sql.NVarChar(sql.MAX), JSON.stringify(input))
      .query(`
        INSERT INTO dbo.orders(order_id,courier_partner,status,request_payload)
        OUTPUT INSERTED.*
        VALUES(@order_id,@courier_partner,@status,@request_payload)
      `);
    return r.recordset[0];
  }

  async updateCourierResult(id: number, result: { courierOrderId?: string; awbNumber?: string; status: ShipmentStatus; request?: unknown; response?: unknown; errorCode?: string; errorMessage?: string }) {
    const pool = await getPool();
    await pool.request()
      .input('id', sql.BigInt, id)
      .input('courier_order_id', sql.NVarChar(200), result.courierOrderId ?? null)
      .input('awb_number', sql.NVarChar(200), result.awbNumber ?? null)
      .input('status', sql.VarChar(30), result.status)
      .input('courier_request_payload', sql.NVarChar(sql.MAX), result.request === undefined ? null : JSON.stringify(result.request))
      .input('courier_response_payload', sql.NVarChar(sql.MAX), result.response === undefined ? null : JSON.stringify(result.response))
      .input('last_error_code', sql.VarChar(100), result.errorCode ?? null)
      .input('last_error_message', sql.NVarChar(1000), result.errorMessage ?? null)
      .query(`
        UPDATE dbo.orders
        SET courier_order_id=@courier_order_id, awb_number=@awb_number, status=@status,
            courier_request_payload=@courier_request_payload,
            courier_response_payload=@courier_response_payload,
            last_error_code=@last_error_code,
            last_error_message=@last_error_message,
            updated_at=SYSUTCDATETIME()
        WHERE id=@id
      `);
  }

  async addTracking(id: number, status: ShipmentStatus, raw: unknown) {
    const pool = await getPool();
    await pool.request()
      .input('order_id', sql.BigInt, id)
      .input('status', sql.VarChar(30), status)
      .input('raw_payload', sql.NVarChar(sql.MAX), JSON.stringify(raw))
      .query(`INSERT INTO dbo.tracking_history(order_id,status,raw_payload) VALUES(@order_id,@status,@raw_payload)`);
  }

  async track(orderId: string) {
    const pool = await getPool();
    const orderResult = await pool.request().input('order_id', sql.NVarChar(100), orderId)
      .query(`SELECT TOP 1 * FROM dbo.orders WHERE order_id=@order_id`);
    const order = orderResult.recordset[0];
    if (!order) return null;
    const events = await pool.request().input('id', sql.BigInt, order.id)
      .query(`SELECT id,status,event_timestamp,raw_payload FROM dbo.tracking_history WHERE order_id=@id ORDER BY event_timestamp ASC,id ASC`);
    return { order, events: events.recordset };
  }
}
