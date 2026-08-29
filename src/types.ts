export type ShipmentStatus =
  | 'CREATED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'FAILED';

export interface Address {
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  mobile: string;
  email?: string;
}

export interface Dimensions {
  height: number;
  length: number;
  breadth: number;
}

export interface NormalizedOrderRequest {
  courier_partner: string;
  order_id: string;
  weight: number;
  payment_mode: string;
  collectable_value: number;
  declared_value: number;
  item_description: string;
  service_type: string;
  dimensions: Dimensions;
  consignee: Address;
  shipper: Address;
}

export interface CourierCreateResult {
  courierOrderId: string;
  awbNumber: string;
  status: ShipmentStatus;
  rawResponse: unknown;
}

export interface CourierTrackResult {
  courierOrderId: string;
  awbNumber?: string;
  status: ShipmentStatus;
  events: Array<{ status: ShipmentStatus; timestamp: string; raw: unknown }>;
  rawResponse: unknown;
}

export interface CourierCancelResult {
  status: ShipmentStatus;
  rawResponse: unknown;
}

export class CourierError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly retryable = false,
    public readonly authenticationFailure = false,
    public readonly raw?: unknown
  ) {
    super(message);
    this.name = 'CourierError';
  }
}

export interface CourierAdapter {
  readonly name: string;
  createOrder(input: NormalizedOrderRequest): Promise<CourierCreateResult>;
  trackOrder(input: { orderId: string; courierOrderId?: string; awbNumber?: string }): Promise<CourierTrackResult>;
  cancelOrder(input: { orderId: string; courierOrderId?: string; awbNumber?: string }): Promise<CourierCancelResult>;
}
