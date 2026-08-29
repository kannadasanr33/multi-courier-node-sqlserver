import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { CourierAdapter, CourierCancelResult, CourierCreateResult, CourierError, CourierTrackResult, NormalizedOrderRequest, ShipmentStatus } from '../types';
import { retry } from '../utils';

function mapStatus(value: unknown): ShipmentStatus {
  const s = String(value ?? 'CREATED').toUpperCase();
  if (['CREATED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'FAILED'].includes(s)) return s as ShipmentStatus;
  if (s.includes('PICK')) return 'PICKED_UP';
  if (s.includes('TRANSIT')) return 'IN_TRANSIT';
  if (s.includes('DELIVER')) return 'DELIVERED';
  if (s.includes('CANCEL')) return 'CANCELLED';
  return 'CREATED';
}

export class UrbaneBoltCourier implements CourierAdapter {
  readonly name = 'urbanebolt';
  private client: AxiosInstance;
  private token?: string;

  constructor() {
    this.client = axios.create({
      baseURL: config.urbanebolt.baseUrl,
      timeout: config.courierTimeoutMs,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  private async authenticate() {
    if (!config.urbanebolt.username || !config.urbanebolt.password) {
      throw new CourierError('COURIER_AUTH_FAILED', 'UrbaneBolt credentials are not configured', false, true);
    }

    try {
      const response = await this.client.post(config.urbanebolt.authPath, {
        username: config.urbanebolt.username,
        password: config.urbanebolt.password,
        customer_code: config.urbanebolt.customerCode
      });
      this.token =
        response.data?.token ??
        response.data?.access_token ??
        response.data?.data?.token ??
        response.data?.data?.access_token;

      if (!this.token) throw new Error('Authentication response did not contain a token');
    } catch (e: any) {
      throw new CourierError('COURIER_AUTH_FAILED', 'UrbaneBolt authentication failed', false, true, e?.response?.data ?? e?.message);
    }
  }

  private headers() {
    return this.token
      ? { [config.urbanebolt.authHeader]: `${config.urbanebolt.tokenPrefix} ${this.token}` }
      : {};
  }

  private async call<T>(fn: () => Promise<T>, allowReauth = true): Promise<T> {
    try {
      return await retry(fn, {
        maxRetries: config.courierMaxRetries,
        baseDelayMs: config.courierRetryDelayMs
      });
    } catch (e: any) {
      const status = e?.response?.status;
      if ((status === 401 || status === 403) && allowReauth) {
        await this.authenticate();
        return this.call(fn, false);
      }
      if (e instanceof CourierError) throw e;
      const retryable = !status || status >= 500 || e?.code === 'ECONNABORTED';
      throw new CourierError(
        status && status < 500 ? 'COURIER_REQUEST_REJECTED' : 'COURIER_UNAVAILABLE',
        'UrbaneBolt request failed',
        retryable,
        false,
        e?.response?.data ?? e?.message
      );
    }
  }

  async createOrder(input: NormalizedOrderRequest): Promise<CourierCreateResult> {
    if (!this.token) await this.authenticate();

    // Keep provider-specific mapping isolated here.
    const payload = {
      order_id: input.order_id,
      weight: input.weight,
      payment_mode: input.payment_mode,
      collectable_value: input.collectable_value,
      declared_value: input.declared_value,
      item_description: input.item_description,
      service_type: input.service_type,
      dimensions: input.dimensions,
      consignee: input.consignee,
      shipper: input.shipper,
      customer_code: config.urbanebolt.customerCode
    };

    const response: any = await this.call(() =>
      this.client.post(config.urbanebolt.createPath, payload, { headers: this.headers() })
    );

    const d = response.data?.data ?? response.data;
    const courierOrderId = d?.order_id ?? d?.orderId ?? d?.shipment_id ?? d?.shipmentId;
    const awbNumber = d?.awb ?? d?.awb_number ?? d?.awbNumber ?? d?.tracking_number;

    if (!courierOrderId || !awbNumber) {
      throw new CourierError('COURIER_INVALID_RESPONSE', 'UrbaneBolt returned an unexpected create response', false, false, response.data);
    }

    return { courierOrderId: String(courierOrderId), awbNumber: String(awbNumber), status: mapStatus(d?.status), rawResponse: response.data };
  }

  async trackOrder(input: { orderId: string; courierOrderId?: string; awbNumber?: string }): Promise<CourierTrackResult> {
    if (!this.token) await this.authenticate();
    const path = config.urbanebolt.trackPath.replace('{courierOrderId}', encodeURIComponent(input.courierOrderId ?? input.orderId));
    const response: any = await this.call(() =>
      this.client.get(path, { headers: this.headers(), params: input.awbNumber ? { awb: input.awbNumber } : undefined })
    );
    const d = response.data?.data ?? response.data;
    return {
      courierOrderId: String(d?.order_id ?? d?.orderId ?? input.courierOrderId ?? input.orderId),
      awbNumber: d?.awb ?? d?.awb_number ?? d?.awbNumber ?? input.awbNumber,
      status: mapStatus(d?.status),
      events: Array.isArray(d?.events)
        ? d.events.map((e: any) => ({ status: mapStatus(e.status), timestamp: e.timestamp ?? new Date().toISOString(), raw: e }))
        : [{ status: mapStatus(d?.status), timestamp: new Date().toISOString(), raw: d }],
      rawResponse: response.data
    };
  }

  async cancelOrder(input: { orderId: string; courierOrderId?: string; awbNumber?: string }): Promise<CourierCancelResult> {
    if (!this.token) await this.authenticate();
    const path = config.urbanebolt.cancelPath.replace('{courierOrderId}', encodeURIComponent(input.courierOrderId ?? input.orderId));
    const response: any = await this.call(() =>
      this.client.post(path, { order_id: input.orderId, awb: input.awbNumber }, { headers: this.headers() })
    );
    return { status: 'CANCELLED', rawResponse: response.data };
  }
}
