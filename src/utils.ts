import crypto from 'crypto';
import { CourierError } from './types';

export function uuid() {
  return crypto.randomUUID();
}

export function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function retry<T>(
  operation: () => Promise<T>,
  options: { maxRetries: number; baseDelayMs: number }
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (!(err instanceof CourierError) || !err.retryable || attempt === options.maxRetries) {
        throw err;
      }
      await sleep(options.baseDelayMs * Math.pow(2, attempt));
    }
  }
  throw lastError;
}
