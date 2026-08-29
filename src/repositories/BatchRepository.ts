import sql from 'mssql';
import { getPool } from '../db';

export class BatchRepository {
  async create(batchId: string, count: number) {
    const pool = await getPool();
    await pool.request()
      .input('batch_id', sql.UniqueIdentifier, batchId)
      .input('total_count', sql.Int, count)
      .query(`INSERT INTO dbo.batches(batch_id,status,total_count) VALUES(@batch_id,'PROCESSING',@total_count)`);
  }

  async addItem(batchId: string, clientOrderId: string, orderId: number | null) {
    const pool = await getPool();
    await pool.request()
      .input('batch_id', sql.UniqueIdentifier, batchId)
      .input('client_order_id', sql.NVarChar(100), clientOrderId)
      .input('order_id', sql.BigInt, orderId)
      .query(`INSERT INTO dbo.batch_items(batch_id,client_order_id,order_id,status) VALUES(@batch_id,@client_order_id,@order_id,'PENDING')`);
  }

  async itemDone(batchId: string, clientOrderId: string, ok: boolean, errorCode?: string, errorMessage?: string) {
    const pool = await getPool();
    await pool.request()
      .input('batch_id', sql.UniqueIdentifier, batchId)
      .input('client_order_id', sql.NVarChar(100), clientOrderId)
      .input('status', sql.VarChar(30), ok ? 'SUCCEEDED' : 'FAILED')
      .input('error_code', sql.VarChar(100), errorCode ?? null)
      .input('error_message', sql.NVarChar(1000), errorMessage ?? null)
      .query(`
        UPDATE dbo.batch_items
        SET status=@status,error_code=@error_code,error_message=@error_message,updated_at=SYSUTCDATETIME()
        WHERE batch_id=@batch_id AND client_order_id=@client_order_id
      `);
  }

  async increment(batchId: string, success: boolean) {
    const pool = await getPool();
    await pool.request()
      .input('batch_id', sql.UniqueIdentifier, batchId)
      .input('success', sql.Bit, success ? 1 : 0)
      .query(`
        UPDATE dbo.batches
        SET success_count=success_count+CASE WHEN @success=1 THEN 1 ELSE 0 END,
            failed_count=failed_count+CASE WHEN @success=0 THEN 1 ELSE 0 END,
            status=CASE WHEN success_count+failed_count+1 >= total_count THEN 'COMPLETED' ELSE 'PROCESSING' END,
            updated_at=SYSUTCDATETIME()
        WHERE batch_id=@batch_id
      `);
  }

  async get(batchId: string) {
    const pool = await getPool();
    const b = await pool.request().input('batch_id', sql.UniqueIdentifier, batchId)
      .query(`SELECT TOP 1 * FROM dbo.batches WHERE batch_id=@batch_id`);
    if (!b.recordset[0]) return null;
    const items = await pool.request().input('batch_id', sql.UniqueIdentifier, batchId)
      .query(`SELECT * FROM dbo.batch_items WHERE batch_id=@batch_id ORDER BY id`);
    return { ...b.recordset[0], items: items.recordset };
  }
}
