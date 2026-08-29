import 'dotenv/config';

const bool = (v: string | undefined, d = false) =>
  v === undefined ? d : ['true', '1', 'yes'].includes(v.toLowerCase());

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  apiKey: process.env.API_KEY || '',
  bulkMaxOrders: Number(process.env.BULK_MAX_ORDERS ?? 100),
  bulkConcurrency: Number(process.env.BULK_CONCURRENCY ?? 10),
  courierTimeoutMs: Number(process.env.COURIER_TIMEOUT_MS ?? 15000),
  courierMaxRetries: Number(process.env.COURIER_MAX_RETRIES ?? 3),
  courierRetryDelayMs: Number(process.env.COURIER_RETRY_DELAY_MS ?? 500),
  mockCourierEnabled: bool(process.env.MOCK_COURIER_ENABLED, true),
  urbanebolt: {
    enabled: bool(process.env.URBANEBOLT_ENABLED, true),
    baseUrl: process.env.URBANEBOLT_BASE_URL ?? 'https://uat.urbanebolt.in',
    authPath: process.env.URBANEBOLT_AUTH_PATH ?? '/api/auth/login',
    createPath: process.env.URBANEBOLT_CREATE_PATH ?? '/api/orders',
    trackPath: process.env.URBANEBOLT_TRACK_PATH ?? '/api/orders/{courierOrderId}/track',
    cancelPath: process.env.URBANEBOLT_CANCEL_PATH ?? '/api/orders/{courierOrderId}/cancel',
    username: process.env.URBANEBOLT_USERNAME ?? '',
    password: process.env.URBANEBOLT_PASSWORD ?? '',
    customerCode: process.env.URBANEBOLT_CUSTOMER_CODE ?? '',
    authHeader: process.env.URBANEBOLT_AUTH_HEADER ?? 'Authorization',
    tokenPrefix: process.env.URBANEBOLT_TOKEN_PREFIX ?? 'Bearer'
  },
  db: {
    server: process.env.DB_SERVER ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 1433),
    database: process.env.DB_NAME ?? 'courier_platform',
    user: process.env.DB_USER ?? 'sa',
    password: process.env.DB_PASSWORD ?? '',
    encrypt: bool(process.env.DB_ENCRYPT, false),
    trustServerCertificate: bool(process.env.DB_TRUST_SERVER_CERTIFICATE, true),
    connectionTimeout: Number(process.env.DB_CONNECTION_TIMEOUT_MS ?? 10000),
    poolMax: Number(process.env.DB_POOL_MAX ?? 10),
    poolMin: Number(process.env.DB_POOL_MIN ?? 0)
  }
};
