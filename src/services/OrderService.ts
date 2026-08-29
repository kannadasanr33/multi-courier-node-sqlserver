import { CourierRegistry } from '../couriers/CourierRegistry';
import { OrderRepository } from '../repositories/OrderRepository';
import { BatchRepository } from '../repositories/BatchRepository';
import { CourierError, NormalizedOrderRequest } from '../types';
import { uuid } from '../utils';
import { config } from '../config';

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly batches: BatchRepository,
    private readonly couriers: CourierRegistry
  ) {}

  async create(input: NormalizedOrderRequest) {
    let existing = await this.orders.findByOrderId(input.order_id);
    if (existing) return { existing: true, order: existing };

    const courier = this.getCourier(input.courier_partner);
    const row = await this.orders.create(input);

    try {
      const result = await courier.createOrder(input);
      await this.orders.updateCourierResult(row.id, {
        courierOrderId: result.courierOrderId,
        awbNumber: result.awbNumber,
        status: result.status,
        request: input,
        response: result.rawResponse
      });
      await this.orders.addTracking(row.id, result.status, result.rawResponse);
      return {
        existing: false,
        order: { ...row, courier_order_id: result.courierOrderId, awb_number: result.awbNumber, status: result.status }
      };
    } catch (e: any) {
      const code = e instanceof CourierError ? e.code : 'COURIER_ERROR';
      const message = e instanceof CourierError ? e.message : 'Courier request failed';
      await this.orders.updateCourierResult(row.id, { status: 'FAILED', request: input, errorCode: code, errorMessage: message });
      await this.orders.addTracking(row.id, 'FAILED', { error: code });
      throw e;
    }
  }

  async track(orderId: string) {
    const found = await this.orders.track(orderId);
    if (!found) return null;
    const courier = this.getCourier(found.order.courier_partner);
    const result = await courier.trackOrder({
      orderId,
      courierOrderId: found.order.courier_order_id,
      awbNumber: found.order.awb_number
    });
    await this.orders.updateCourierResult(found.order.id, {
      courierOrderId: result.courierOrderId,
      awbNumber: result.awbNumber,
      status: result.status,
      response: result.rawResponse
    });
    for (const event of result.events) {
      await this.orders.addTracking(found.order.id, event.status, event.raw);
    }
    return await this.orders.track(orderId);
  }

  async cancel(orderId: string) {
    const found = await this.orders.track(orderId);
    if (!found) return null;
    const courier = this.getCourier(found.order.courier_partner);
    const result = await courier.cancelOrder({
      orderId,
      courierOrderId: found.order.courier_order_id,
      awbNumber: found.order.awb_number
    });
    await this.orders.updateCourierResult(found.order.id, {
      status: result.status,
      response: result.rawResponse
    });
    await this.orders.addTracking(found.order.id, result.status, result.rawResponse);
    return await this.orders.track(orderId);
  }

  async createBulk(inputs: NormalizedOrderRequest[]) {
    const batchId = uuid();
    await this.batches.create(batchId, inputs.length);

    for (const input of inputs) {
      const existing = await this.orders.findByOrderId(input.order_id);
      await this.batches.addItem(batchId, input.order_id, existing?.id ?? null);
    }

    setImmediate(() => this.processBulk(batchId, inputs).catch(() => undefined));
    return batchId;
  }

  private async processBulk(batchId: string, inputs: NormalizedOrderRequest[]) {
    let cursor = 0;
    const worker = async () => {
      while (true) {
        const index = cursor++;
        if (index >= inputs.length) return;
        const input = inputs[index];
        try {
          await this.create(input);
          await this.batches.itemDone(batchId, input.order_id, true);
          await this.batches.increment(batchId, true);
        } catch (e: any) {
          const code = e instanceof CourierError ? e.code : 'INTERNAL_ERROR';
          const message = e instanceof CourierError ? e.message : 'Order processing failed';
          await this.batches.itemDone(batchId, input.order_id, false, code, message);
          await this.batches.increment(batchId, false);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(config.bulkConcurrency, inputs.length) }, worker));
  }

  getCourier(name: string) {
    try {
      return this.couriers.get(name);
    } catch {
      const supported = this.couriers.list().join(', ');
      throw new CourierError('UNKNOWN_COURIER', `Unknown courier_partner. Supported couriers: ${supported}`);
    }
  }

  listCouriers() {
    return this.couriers.list();
  }
}
