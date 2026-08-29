import { Request, Response, NextFunction } from 'express';
import { orderSchema, bulkSchema } from './validation';
import { OrderService } from './services/OrderService';

export function createControllers(service: OrderService) {
  return {
    create: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = orderSchema.parse(req.body);
        const result = await service.create(input);
        res.status(result.existing ? 200 : 201).json({ success: true, data: result.order, request_id: req.requestId });
      } catch (e) { next(e); }
    },

    track: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await service.track(req.params.order_id);
        if (!result) return res.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found', request_id: req.requestId } });
        res.json({ success: true, data: result, request_id: req.requestId });
      } catch (e) { next(e); }
    },

    cancel: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await service.cancel(req.params.order_id);
        if (!result) return res.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found', request_id: req.requestId } });
        res.json({ success: true, data: result, request_id: req.requestId });
      } catch (e) { next(e); }
    },

    bulk: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = bulkSchema.parse(req.body);
        const batchId = await service.createBulk(input.orders);
        res.status(202).json({ success: true, data: { batch_id: batchId, status: 'PROCESSING' }, request_id: req.requestId });
      } catch (e) { next(e); }
    },

    batch: async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await service['batches'].get(req.params.batch_id);
        if (!result) return res.status(404).json({ success: false, error: { code: 'BATCH_NOT_FOUND', message: 'Batch not found', request_id: req.requestId } });
        res.json({ success: true, data: result, request_id: req.requestId });
      } catch (e) { next(e); }
    },

    couriers: (_req: Request, res: Response) => res.json({ success: true, data: service.listCouriers() })
  };
}
