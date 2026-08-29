import { orderSchema } from '../src/validation';

test('validates normalized order', () => {
  const result = orderSchema.safeParse({
    courier_partner: 'mockcourier',
    order_id: 'T-1',
    weight: 1,
    payment_mode: 'COD',
    collectable_value: 10,
    declared_value: 10,
    item_description: 'Test',
    service_type: 'STANDARD',
    dimensions: { height: 1, length: 2, breadth: 3 },
    consignee: { name: 'A', address: 'X', city: 'Chennai', state: 'TN', pincode: '600001', mobile: '9876543210' },
    shipper: { name: 'B', address: 'Y', city: 'Chennai', state: 'TN', pincode: '600002', mobile: '9876543211' }
  });
  expect(result.success).toBe(true);
});
