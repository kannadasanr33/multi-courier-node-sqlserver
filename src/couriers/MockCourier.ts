import { CourierAdapter, CourierCancelResult, CourierCreateResult, CourierError, CourierTrackResult } from '../types';
import { sleep } from '../utils';

export class MockCourier implements CourierAdapter {
  readonly name = 'mockcourier';

  async createOrder(input: any): Promise<CourierCreateResult> {
    await sleep(100);
    return {
      courierOrderId: `MCK-${input.order_id}`,
      awbNumber: `MCK${Date.now()}${Math.floor(Math.random() * 1000)}`,
      status: 'CREATED',
      rawResponse: { mock: true, message: 'Shipment created', order_id: input.order_id }
    };
  }

  async trackOrder(input: { orderId: string; courierOrderId?: string; awbNumber?: string }): Promise<CourierTrackResult> {
    await sleep(75);
    return {
      courierOrderId: input.courierOrderId ?? `MCK-${input.orderId}`,
      awbNumber: input.awbNumber,
      status: 'IN_TRANSIT',
      events: [
        { status: 'CREATED', timestamp: new Date(Date.now() - 3600000).toISOString(), raw: { mock: true } },
        { status: 'IN_TRANSIT', timestamp: new Date().toISOString(), raw: { mock: true } }
      ],
      rawResponse: { mock: true, status: 'IN_TRANSIT' }
    };
  }

  async cancelOrder(input: { orderId: string; courierOrderId?: string }): Promise<CourierCancelResult> {
    await sleep(75);
    if (!input.courierOrderId) throw new CourierError('COURIER_ORDER_NOT_FOUND', 'Courier order ID is missing');
    return { status: 'CANCELLED', rawResponse: { mock: true, cancelled: true } };
  }
}
