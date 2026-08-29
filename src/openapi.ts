const addressExample = {
  name: 'John Doe',
  address: '123 Main Street',
  city: 'Chennai',
  state: 'Tamil Nadu',
  pincode: '600001',
  mobile: '9876543210',
  email: 'john@example.com'
};

const orderExample = {
  courier_partner: 'mockcourier',
  order_id: 'ORDER-1001',
  weight: 1.5,
  payment_mode: 'COD',
  collectable_value: 500,
  declared_value: 500,
  item_description: 'Electronics',
  service_type: 'STANDARD',
  dimensions: { height: 10, length: 15, breadth: 10 },
  consignee: addressExample,
  shipper: {
    name: 'Acme Corp',
    address: '456 Industrial Area',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600002',
    mobile: '9876543211'
  }
};

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Multi-Courier Integration Platform',
    version: '1.0.0',
    description:
      'Unified courier-agnostic REST API for creating, tracking, cancelling, and bulk-processing shipments.'
  },
  servers: [{ url: '/', description: 'Current host' }],
  tags: [
    { name: 'Health', description: 'Service availability' },
    { name: 'Couriers', description: 'Registered courier adapters' },
    { name: 'Orders', description: 'Create, track, and cancel shipments' },
    { name: 'Batches', description: 'Background bulk processing' }
  ],
  security: [{ ApiKeyAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        security: [],
        responses: {
          '200': {
            description: 'API and database are available',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' }
              }
            }
          },
          '503': {
            description: 'Database unavailable',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' }
              }
            }
          }
        }
      }
    },
    '/api/v1/couriers': {
      get: {
        tags: ['Couriers'],
        summary: 'List supported courier partners',
        responses: {
          '200': {
            description: 'Registered courier names',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CouriersResponse' }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },
    '/api/v1/orders': {
      post: {
        tags: ['Orders'],
        summary: 'Create a shipment',
        description:
          'Creates a courier order. Submitting the same `order_id` again returns the existing record (HTTP 200).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/OrderRequest' },
              example: orderExample
            }
          }
        },
        responses: {
          '201': {
            description: 'Order created',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrderResponse' }
              }
            }
          },
          '200': {
            description: 'Existing order returned (idempotent replay)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrderResponse' }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '502': { $ref: '#/components/responses/CourierError' },
          '503': { $ref: '#/components/responses/CourierError' }
        }
      }
    },
    '/api/v1/orders/{order_id}/track': {
      get: {
        tags: ['Orders'],
        summary: 'Track a shipment',
        parameters: [{ $ref: '#/components/parameters/OrderId' }],
        responses: {
          '200': {
            description: 'Order plus tracking history',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TrackResponse' }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
          '502': { $ref: '#/components/responses/CourierError' },
          '503': { $ref: '#/components/responses/CourierError' }
        }
      }
    },
    '/api/v1/orders/{order_id}/cancel': {
      post: {
        tags: ['Orders'],
        summary: 'Cancel a shipment',
        parameters: [{ $ref: '#/components/parameters/OrderId' }],
        responses: {
          '200': {
            description: 'Updated order plus tracking history',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TrackResponse' }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' },
          '502': { $ref: '#/components/responses/CourierError' },
          '503': { $ref: '#/components/responses/CourierError' }
        }
      }
    },
    '/api/v1/orders/bulk': {
      post: {
        tags: ['Batches'],
        summary: 'Create orders in bulk',
        description:
          'Accepts 1–100 orders and returns a `batch_id` immediately. Processing continues in the background.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/BulkOrderRequest' },
              example: { orders: [orderExample] }
            }
          }
        },
        responses: {
          '202': {
            description: 'Batch accepted for processing',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/BulkAcceptedResponse' }
              }
            }
          },
          '400': { $ref: '#/components/responses/ValidationError' },
          '401': { $ref: '#/components/responses/Unauthorized' }
        }
      }
    },
    '/api/v1/batches/{batch_id}': {
      get: {
        tags: ['Batches'],
        summary: 'Get bulk batch status',
        parameters: [
          {
            name: 'batch_id',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid' }
          }
        ],
        responses: {
          '200': {
            description: 'Batch and per-order item status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/BatchResponse' }
              }
            }
          },
          '401': { $ref: '#/components/responses/Unauthorized' },
          '404': { $ref: '#/components/responses/NotFound' }
        }
      }
    }
  },
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
        description: 'Required when `API_KEY` is set on the server. Health and Swagger UI are public.'
      }
    },
    parameters: {
      OrderId: {
        name: 'order_id',
        in: 'path',
        required: true,
        schema: { type: 'string', maxLength: 100 },
        example: 'ORDER-1001'
      }
    },
    responses: {
      Unauthorized: {
        description: 'Missing or invalid API key',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      ValidationError: {
        description: 'Request body failed validation',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      NotFound: {
        description: 'Resource not found',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      },
      CourierError: {
        description: 'Upstream courier failure',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' }
          }
        }
      }
    },
    schemas: {
      Address: {
        type: 'object',
        required: ['name', 'address', 'city', 'state', 'pincode', 'mobile'],
        properties: {
          name: { type: 'string', minLength: 1 },
          address: { type: 'string', minLength: 1 },
          city: { type: 'string', minLength: 1 },
          state: { type: 'string', minLength: 1 },
          pincode: { type: 'string', minLength: 4 },
          mobile: { type: 'string', minLength: 7 },
          email: { type: 'string', format: 'email' }
        }
      },
      Dimensions: {
        type: 'object',
        required: ['height', 'length', 'breadth'],
        properties: {
          height: { type: 'number', exclusiveMinimum: true, minimum: 0 },
          length: { type: 'number', exclusiveMinimum: true, minimum: 0 },
          breadth: { type: 'number', exclusiveMinimum: true, minimum: 0 }
        }
      },
      OrderRequest: {
        type: 'object',
        required: [
          'courier_partner',
          'order_id',
          'weight',
          'payment_mode',
          'collectable_value',
          'declared_value',
          'item_description',
          'service_type',
          'dimensions',
          'consignee',
          'shipper'
        ],
        properties: {
          courier_partner: { type: 'string', example: 'mockcourier' },
          order_id: { type: 'string', minLength: 1, maxLength: 100 },
          weight: { type: 'number', exclusiveMinimum: true, minimum: 0 },
          payment_mode: { type: 'string', example: 'COD' },
          collectable_value: { type: 'number', minimum: 0 },
          declared_value: { type: 'number', minimum: 0 },
          item_description: { type: 'string' },
          service_type: { type: 'string', example: 'STANDARD' },
          dimensions: { $ref: '#/components/schemas/Dimensions' },
          consignee: { $ref: '#/components/schemas/Address' },
          shipper: { $ref: '#/components/schemas/Address' }
        }
      },
      BulkOrderRequest: {
        type: 'object',
        required: ['orders'],
        properties: {
          orders: {
            type: 'array',
            minItems: 1,
            maxItems: 100,
            items: { $ref: '#/components/schemas/OrderRequest' }
          }
        }
      },
      ShipmentStatus: {
        type: 'string',
        enum: ['CREATED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'FAILED']
      },
      OrderRecord: {
        type: 'object',
        properties: {
          id: { type: 'integer', format: 'int64' },
          order_id: { type: 'string' },
          courier_partner: { type: 'string' },
          courier_order_id: { type: 'string', nullable: true },
          awb_number: { type: 'string', nullable: true },
          status: { $ref: '#/components/schemas/ShipmentStatus' },
          request_payload: { type: 'string', nullable: true },
          courier_request_payload: { type: 'string', nullable: true },
          courier_response_payload: { type: 'string', nullable: true },
          last_error_code: { type: 'string', nullable: true },
          last_error_message: { type: 'string', nullable: true },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      TrackingEvent: {
        type: 'object',
        properties: {
          id: { type: 'integer', format: 'int64' },
          status: { $ref: '#/components/schemas/ShipmentStatus' },
          event_timestamp: { type: 'string', format: 'date-time' },
          raw_payload: { type: 'string', nullable: true }
        }
      },
      OrderResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/OrderRecord' },
          request_id: { type: 'string' }
        }
      },
      TrackResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              order: { $ref: '#/components/schemas/OrderRecord' },
              events: {
                type: 'array',
                items: { $ref: '#/components/schemas/TrackingEvent' }
              }
            }
          },
          request_id: { type: 'string' }
        }
      },
      CouriersResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { type: 'string' },
            example: ['mockcourier', 'urbanebolt']
          }
        }
      },
      BulkAcceptedResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              batch_id: { type: 'string', format: 'uuid' },
              status: { type: 'string', example: 'PROCESSING' }
            }
          },
          request_id: { type: 'string' }
        }
      },
      BatchItem: {
        type: 'object',
        properties: {
          id: { type: 'integer', format: 'int64' },
          batch_id: { type: 'string', format: 'uuid' },
          order_id: { type: 'integer', format: 'int64', nullable: true },
          client_order_id: { type: 'string' },
          status: { type: 'string', example: 'SUCCEEDED' },
          error_code: { type: 'string', nullable: true },
          error_message: { type: 'string', nullable: true },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' }
        }
      },
      BatchResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              batch_id: { type: 'string', format: 'uuid' },
              status: { type: 'string', example: 'COMPLETED' },
              total_count: { type: 'integer' },
              success_count: { type: 'integer' },
              failed_count: { type: 'integer' },
              created_at: { type: 'string', format: 'date-time' },
              updated_at: { type: 'string', format: 'date-time' },
              items: {
                type: 'array',
                items: { $ref: '#/components/schemas/BatchItem' }
              }
            }
          },
          request_id: { type: 'string' }
        }
      },
      HealthResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'UP' },
              database: { type: 'string', example: 'UP' }
            }
          },
          request_id: { type: 'string' }
        }
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              fields: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    field: { type: 'string' },
                    message: { type: 'string' }
                  }
                }
              },
              request_id: { type: 'string' }
            }
          }
        }
      }
    }
  }
};
