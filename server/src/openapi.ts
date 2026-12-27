/**
 * The API contract is kept beside the server rather than generated from a
 * second validation system. Runtime validation remains owned by the existing
 * Zod validators and controllers.
 */
export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Shree Traders Mini ERP API',
    version: '1.0.0',
    description: 'Authenticated ERP API. All protected routes use the HttpOnly session cookie.',
  },
  servers: [{ url: '/api' }],
  tags: [
    { name: 'Authentication' },
    { name: 'Customers' },
    { name: 'Products and inventory' },
    { name: 'Orders' },
    { name: 'Invoices' },
    { name: 'Dashboard' },
  ],
  paths: {
    '/health': { get: { tags: ['Authentication'], summary: 'Database health', responses: ok() } },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Create a cookie session',
        requestBody: jsonBody({
          email: { type: 'string', format: 'email' },
          password: { type: 'string' },
        }),
        responses: responses(200, 'User session created'),
      },
    },
    '/auth/me': protectedGet('Return the current user', 'Authentication'),
    '/auth/logout': {
      post: protectedOperation('End the current cookie session', undefined, 'Authentication'),
    },
    '/customers': {
      get: listOperation('Customers'),
      post: protectedOperation('Create a customer', 'CustomerCreate', 'Customers'),
    },
    '/customers/{id}': {
      parameters: [idParameter()],
      get: protectedOperation('Get a customer', undefined, 'Customers'),
      patch: protectedOperation('Update a customer', 'CustomerPatch', 'Customers'),
      delete: adminOperation('Deactivate a customer', undefined, 'Customers'),
    },
    '/products': {
      get: listOperation('Products', 'Products and inventory'),
      post: adminOperation('Create a product', 'ProductCreate', 'Products and inventory'),
    },
    '/products/{id}': {
      parameters: [idParameter()],
      get: protectedOperation('Get a product', undefined, 'Products and inventory'),
      patch: adminOperation('Update a product', 'ProductPatch', 'Products and inventory'),
      delete: adminOperation('Deactivate a product', undefined, 'Products and inventory'),
    },
    '/inventory': { get: listOperation('Inventory', 'Products and inventory') },
    '/inventory/{productId}/ledger': {
      parameters: [idParameter('productId')],
      get: protectedOperation(
        'Get a paginated stock ledger; reason is an optional filter',
        undefined,
        'Products and inventory',
      ),
    },
    '/orders': {
      get: listOperation(
        'Orders; status, q, sortBy, sortOrder and pagination are supported',
        'Orders',
      ),
      post: protectedOperation('Create a draft order', 'OrderInput', 'Orders'),
    },
    '/orders/{id}': {
      parameters: [idParameter()],
      get: protectedOperation('Get an order', undefined, 'Orders'),
      patch: protectedOperation('Edit a draft order', 'OrderInput', 'Orders'),
    },
    '/orders/{id}/audit': {
      parameters: [idParameter('id')],
      get: protectedOperation('Get chronological order audit events', undefined, 'Orders'),
    },
    '/orders/{id}/confirm': {
      parameters: [idParameter()],
      post: protectedOperation('Confirm a draft and deduct stock', undefined, 'Orders'),
    },
    '/orders/{id}/invoice': {
      parameters: [idParameter()],
      post: protectedOperation('Create an invoice for a confirmed order', undefined, 'Invoices'),
    },
    '/orders/{id}/cancel': {
      parameters: [idParameter()],
      post: adminOperation(
        'Cancel an order and restore stock when applicable',
        undefined,
        'Orders',
      ),
    },
    '/invoices': { get: listOperation('Invoices', 'Invoices') },
    '/invoices/{id}': {
      parameters: [idParameter()],
      get: protectedOperation('Get an invoice snapshot', undefined, 'Invoices'),
    },
    '/dashboard': { get: protectedOperation('Get dashboard metrics', undefined, 'Dashboard') },
  },
  components: {
    securitySchemes: {
      sessionCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 'st_session',
        description: 'HttpOnly, Secure in production, SameSite=Lax session cookie',
      },
    },
    schemas: {
      CustomerCreate: {
        type: 'object',
        required: ['name', 'phone', 'stateCode'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string', minLength: 7, maxLength: 20 },
          address: { type: 'string', maxLength: 500, default: '' },
          stateCode: { type: 'string', pattern: '^\\d{2}$' },
          gstin: { type: 'string', pattern: '^[0-9]{2}[A-Z0-9]{13}$' },
        },
        additionalProperties: false,
      },
      CustomerPatch: {
        type: 'object',
        description: 'Partial customer update. Activation cannot be changed here.',
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string', minLength: 7, maxLength: 20 },
          address: { type: 'string', maxLength: 500 },
          stateCode: { type: 'string', pattern: '^\\d{2}$' },
          gstin: { type: 'string', pattern: '^[0-9]{2}[A-Z0-9]{13}$' },
        },
        additionalProperties: false,
      },
      ProductCreate: {
        type: 'object',
        required: ['name', 'sku', 'price', 'gstRate', 'reorderLevel'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          sku: { type: 'string', minLength: 1, maxLength: 40 },
          description: { type: 'string', maxLength: 1000 },
          unit: { type: 'string', enum: ['Pcs', 'Kg', 'Box'], default: 'Pcs' },
          price: { type: 'number', minimum: 0 },
          gstRate: { type: 'number', enum: [0, 5, 12, 18, 28] },
          openingStock: { type: 'integer', minimum: 0, default: 0 },
          reorderLevel: { type: 'integer', minimum: 0 },
          active: { type: 'boolean' },
        },
        additionalProperties: false,
      },
      ProductPatch: {
        type: 'object',
        description: 'Partial product update. Stock and openingStock are forbidden on PATCH.',
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 120 },
          sku: { type: 'string', minLength: 1, maxLength: 40 },
          description: { type: 'string', maxLength: 1000 },
          unit: { type: 'string', enum: ['Pcs', 'Kg', 'Box'] },
          price: { type: 'number', minimum: 0 },
          gstRate: { type: 'number', enum: [0, 5, 12, 18, 28] },
          reorderLevel: { type: 'integer', minimum: 0 },
          active: { type: 'boolean' },
        },
        additionalProperties: false,
      },
      OrderInput: {
        type: 'object',
        required: ['customer', 'lines', 'placeOfSupply'],
        properties: {
          customer: { type: 'string', pattern: '^[a-f\\d]{24}$' },
          placeOfSupply: { type: 'string', pattern: '^\\d{2}$' },
          lines: {
            type: 'array',
            minItems: 1,
            maxItems: 100,
            items: {
              type: 'object',
              required: ['product', 'quantity'],
              additionalProperties: false,
              properties: {
                product: { type: 'string', pattern: '^[a-f\\d]{24}$' },
                quantity: { type: 'integer', minimum: 1 },
              },
            },
          },
        },
        additionalProperties: false,
      },
      OrderAudit: {
        type: 'object',
        required: ['order', 'action', 'actor', 'createdAt'],
        properties: {
          order: { type: 'string' },
          orderNumber: { type: 'string' },
          action: {
            type: 'string',
            enum: [
              'ORDER_CREATED',
              'ORDER_UPDATED',
              'ORDER_CONFIRMED',
              'ORDER_INVOICED',
              'ORDER_CANCELLED',
            ],
          },
          actor: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              email: { type: 'string' },
              role: { type: 'string' },
            },
          },
          previousStatus: { type: 'string' },
          resultingStatus: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Page: {
        type: 'object',
        properties: {
          data: { type: 'array', items: {} },
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
        },
      },
      Error: { type: 'object', properties: { message: { type: 'string' } } },
    },
  },
} as const;

function ok() {
  return { '200': { description: 'Success' }, '401': { description: 'Authentication required' } };
}
function responses(status = 200, description = 'Success') {
  return {
    [status]: { description },
    '400': { description: 'Validation error' },
    '401': { description: 'Authentication required' },
    '404': { description: 'Not found' },
    '409': { description: 'Lifecycle conflict' },
  };
}
function security() {
  return [{ sessionCookie: [] }];
}
function protectedOperation(summary: string, schema?: string, tag = 'Orders') {
  return {
    summary,
    tags: [tag],
    security: security(),
    requestBody: schema ? jsonBodyRef(schema) : undefined,
    responses: responses(),
  };
}
function protectedGet(summary: string, tag = 'Orders') {
  return { get: protectedOperation(summary, undefined, tag) };
}
function adminOperation(summary: string, schema?: string, tag = 'Products and inventory') {
  return {
    summary,
    tags: [tag],
    description: 'Admin role required.',
    security: security(),
    requestBody: schema ? jsonBodyRef(schema) : undefined,
    responses: { ...responses(), '403': { description: 'Admin role required' } },
  };
}
function listOperation(summary: string, tag = 'Customers') {
  return {
    summary,
    tags: [tag],
    description: `${summary}. Supports page (1-100000), limit (1-100), q, sortBy and sortOrder where applicable.`,
    security: security(),
    parameters: [query('page', 'integer'), query('limit', 'integer'), query('q')],
    responses: responses(),
  };
}
function query(name: string, type = 'string') {
  return { name, in: 'query', required: false, schema: { type } };
}
function idParameter(name = 'id') {
  return {
    name,
    in: 'path',
    required: true,
    schema: { type: 'string', pattern: '^[a-f\\d]{24}$' },
  };
}
function jsonBody(properties: Record<string, unknown>) {
  return {
    required: true,
    content: { 'application/json': { schema: { type: 'object', properties } } },
  };
}
function jsonBodyRef(ref: string) {
  return {
    required: true,
    content: { 'application/json': { schema: { $ref: `#/components/schemas/${ref}` } } },
  };
}
