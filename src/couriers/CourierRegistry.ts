import { config } from '../config';
import { CourierAdapter } from '../types';
import { MockCourier } from './MockCourier';
import { UrbaneBoltCourier } from './UrbaneBoltCourier';

export class CourierRegistry {
  private readonly adapters = new Map<string, CourierAdapter>();

  constructor() {
    if (config.mockCourierEnabled) this.register(new MockCourier());
    if (config.urbanebolt.enabled) this.register(new UrbaneBoltCourier());
  }

  register(adapter: CourierAdapter) {
    this.adapters.set(adapter.name.toLowerCase(), adapter);
  }

  get(name: string): CourierAdapter {
    const adapter = this.adapters.get(name.toLowerCase());
    if (!adapter) {
      throw new Error(`UNKNOWN_COURIER:${[...this.adapters.keys()].join(',')}`);
    }
    return adapter;
  }

  list() {
    return [...this.adapters.keys()];
  }
}
