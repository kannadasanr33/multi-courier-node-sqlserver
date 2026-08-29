import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { createControllers } from './controllers';
import { requestId, apiKey, errorHandler } from './middleware';
import { OrderService } from './services/OrderService';
import { OrderRepository } from './repositories/OrderRepository';
import { BatchRepository } from './repositories/BatchRepository';
import { CourierRegistry } from './couriers/CourierRegistry';
import { getPool } from './db';
import { openApiSpec } from './openapi';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(requestId);

  app.get('/api-docs.json', (_req, res) => res.json(openApiSpec));
  app.use(
    '/api-docs',
    ...swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
      customSiteTitle: 'Multi-Courier API',
      swaggerOptions: { persistAuthorization: true }
    })
  );

  app.use(apiKey);

  const service = new OrderService(new OrderRepository(), new BatchRepository(), new CourierRegistry());
  const c = createControllers(service);

  app.get('/health', async (req, res) => {
    try {
      const pool = await getPool();
      await pool.request().query('SELECT 1 AS ok');
      res.json({ success: true, data: { status: 'UP', database: 'UP' }, request_id: req.requestId });
    } catch {
      res.status(503).json({ success: false, error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable', request_id: req.requestId } });
    }
  });

  app.get('/api/v1/couriers', c.couriers);
  app.post('/api/v1/orders', c.create);
  app.get('/api/v1/orders/:order_id/track', c.track);
  app.post('/api/v1/orders/:order_id/cancel', c.cancel);
  app.post('/api/v1/orders/bulk', c.bulk);
  app.get('/api/v1/batches/:batch_id', c.batch);

  app.use(errorHandler);
  return app;
}
