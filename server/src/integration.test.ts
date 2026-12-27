import 'dotenv/config';
import request from 'supertest';
import type { Response } from 'supertest';
import assert from 'node:assert/strict';
import { before, after, describe, it } from 'node:test';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.SWAGGER_ENABLED = 'true';
process.env.LOG_LEVEL = 'silent';
const configuredTest = process.env.MONGODB_TEST_URI || '';
if (!configuredTest) throw new Error('MONGODB_TEST_URI is required for integration tests');
const testUri = configuredTest;
const { default: app } = await import('./index.js');
const { User, Customer, Product, Order, Invoice, StockLedger, Counter, OrderAudit } = await import(
  './models.js'
);
let adminToken = '',
  salesToken = '';
const auth = (cookie: string) => ({ Cookie: cookie });
type OrderLineInput = { product: string; quantity: number };
type IdRecord = { _id: string };
type OrderNumberRecord = { orderNumber: string };
type InvoiceNumberRecord = { invoiceNumber?: string | null };

const postOrder = (
  token: string,
  customer: string,
  lines: OrderLineInput[],
  placeOfSupply = '23',
) => request(app).post('/api/orders').set(auth(token)).send({ customer, placeOfSupply, lines });

before(async () => {
  assert.ok(
    testUri.startsWith('mongodb://') || testUri.startsWith('mongodb+srv://'),
    'Test URI must be a MongoDB URI',
  );
  await mongoose.connect(testUri, { serverSelectionTimeoutMS: 15000 });
  assert.equal(
    mongoose.connection.name,
    'shree_traders_erp_test',
    'Refusing to run outside shree_traders_erp_test',
  );
  await Promise.all([
    Customer.createIndexes(),
    Product.createIndexes(),
    Order.createIndexes(),
    Invoice.createIndexes(),
    StockLedger.createIndexes(),
    OrderAudit.createIndexes(),
  ]);
  const [customerIndexes, productIndexes, orderIndexes, invoiceIndexes] = await Promise.all([
    Customer.collection.indexes(),
    Product.collection.indexes(),
    Order.collection.indexes(),
    Invoice.collection.indexes(),
  ]);
  assert.ok(customerIndexes.some((index) => index.name === 'active_1_createdAt_-1__id_1'));
  assert.ok(productIndexes.some((index) => index.name === 'active_1_stock_1__id_1'));
  assert.ok(orderIndexes.some((index) => index.name === 'status_1_createdAt_-1__id_1'));
  assert.ok(invoiceIndexes.some((index) => index.name === 'issuedAt_-1__id_1'));
  await Promise.all([
    User.deleteMany({}),
    Customer.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({}),
    Invoice.deleteMany({}),
    StockLedger.deleteMany({}),
    Counter.deleteMany({}),
    OrderAudit.deleteMany({}),
  ]);
  const [admin, sales] = await User.create([
    {
      name: 'Integration Admin',
      email: 'integration-admin@shreetraders.in',
      passwordHash: await bcrypt.hash('Admin@123', 4),
      role: 'admin',
    },
    {
      name: 'Integration Sales',
      email: 'integration-sales@shreetraders.in',
      passwordHash: await bcrypt.hash('Sales@123', 4),
      role: 'sales',
    },
  ]);
  const login = async (email: string, password: string) => {
    const result = await request(app).post('/api/auth/login').send({ email, password });
    assert.equal(result.body.token, undefined);
    const cookie = result.headers['set-cookie']?.[0]?.split(';')[0];
    assert.ok(cookie, 'Login must set an HttpOnly session cookie');
    return cookie;
  };
  adminToken = await login(admin.email, 'Admin@123');
  salesToken = await login(sales.email, 'Sales@123');
});
after(async () => {
  await Promise.all([
    User.deleteMany({}),
    Customer.deleteMany({}),
    Product.deleteMany({}),
    Order.deleteMany({}),
    Invoice.deleteMany({}),
    StockLedger.deleteMany({}),
    Counter.deleteMany({}),
    OrderAudit.deleteMany({}),
  ]);
  await mongoose.disconnect();
});

describe('Phase 7 order audit and API documentation', { concurrency: false }, () => {
  it('records lifecycle events with server identity and rolls back failed confirmation audit writes', async () => {
    const customer = await Customer.create({
      name: 'Audit Customer',
      phone: '9000090001',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Audit Product',
      sku: 'IT-AUDIT-1',
      price: 1,
      gstRate: 18,
      stock: 1000,
      reorderLevel: 1,
    });
    const draft = (
      await postOrder(salesToken, customer.id, [{ product: product.id, quantity: 1001 }]).expect(
        201,
      )
    ).body as IdRecord;
    const createdAudit = await OrderAudit.find({ order: draft._id }).lean();
    assert.deepEqual(
      createdAudit.map((event) => event.action),
      ['ORDER_CREATED'],
    );
    assert.equal(createdAudit[0]?.actor?.role, 'sales');
    await request(app).post(`/api/orders/${draft._id}/confirm`).set(auth(salesToken)).expect(409);
    assert.equal(await OrderAudit.countDocuments({ order: draft._id }), 1);

    await Product.updateOne({ _id: product.id }, { $set: { stock: 1100 } });
    await request(app).post(`/api/orders/${draft._id}/confirm`).set(auth(salesToken)).expect(200);
    const confirmed = await OrderAudit.find({ order: draft._id }).sort({ createdAt: 1 }).lean();
    assert.deepEqual(
      confirmed.map((event) => event.action),
      ['ORDER_CREATED', 'ORDER_CONFIRMED'],
    );
    assert.equal(confirmed[1]?.previousStatus, 'draft');
    assert.equal(confirmed[1]?.resultingStatus, 'confirmed');
  });

  it('protects the audit endpoint and exposes only bounded chronological history', async () => {
    const customer = await Customer.create({
      name: 'Audit API Customer',
      phone: '9000090002',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Audit API Product',
      sku: 'IT-AUDIT-2',
      price: 1,
      gstRate: 5,
      stock: 100,
      reorderLevel: 1,
    });
    const order = (
      await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }]).expect(201)
    ).body as IdRecord;
    await request(app)
      .get(`/api/orders/${order._id}/audit?limit=1&page=1`)
      .set(auth(adminToken))
      .expect(200)
      .then((response) => {
        assert.equal(response.body.total, 1);
        assert.equal(response.body.data[0].action, 'ORDER_CREATED');
      });
    await request(app)
      .get(`/api/orders/${order._id}/audit?limit=101`)
      .set(auth(adminToken))
      .expect(400);
    await request(app).get(`/api/orders/${order._id}/audit`).expect(401);
    await request(app).get('/api/orders/not-an-id/audit').set(auth(adminToken)).expect(400);
    await request(app)
      .get('/api/orders/000000000000000000000000/audit')
      .set(auth(adminToken))
      .expect(404);
    for (let i = 0; i < 20; i += 1)
      await request(app)
        .patch(`/api/orders/${order._id}`)
        .set(auth(adminToken))
        .send({
          customer: customer.id,
          placeOfSupply: '23',
          lines: [{ product: product.id, quantity: 1 }],
        })
        .expect(200);
    const secondAuditPage = await request(app)
      .get(`/api/orders/${order._id}/audit?page=2&limit=20`)
      .set(auth(adminToken))
      .expect(200);
    assert.equal(secondAuditPage.body.total, 21);
    assert.equal(secondAuditPage.body.page, 2);
    assert.equal(secondAuditPage.body.data.length, 1);
  });

  it('serves the documented API only when explicitly enabled and without credentials', async () => {
    const document = await request(app).get('/api/openapi.json').expect(200);
    assert.equal(document.body.openapi, '3.0.3');
    assert.ok(document.body.paths['/orders/{id}/audit']);
    assert.deepEqual(document.body.components.schemas.ProductCreate.required, [
      'name',
      'sku',
      'price',
      'gstRate',
      'reorderLevel',
    ]);
    assert.equal(
      document.body.components.schemas.ProductCreate.properties.openingStock.type,
      'integer',
    );
    assert.deepEqual(document.body.components.schemas.ProductPatch.required, undefined);
    assert.equal(document.body.components.schemas.ProductPatch.properties.openingStock, undefined);
    assert.deepEqual(document.body.components.schemas.CustomerPatch.required, undefined);
    assert.equal(JSON.stringify(document.body).includes('JWT_SECRET'), false);
    await request(app).get('/api/docs/').expect(200);
  });

  after(async () => {
    await Promise.all([
      Customer.deleteMany({}),
      Product.deleteMany({}),
      Order.deleteMany({}),
      Invoice.deleteMany({}),
      StockLedger.deleteMany({}),
      Counter.deleteMany({}),
      OrderAudit.deleteMany({}),
    ]);
  });
});

describe('Phase 8 request correlation and health', { concurrency: false }, () => {
  it('returns a validated request ID and does not accept an unsafe incoming identifier', async () => {
    const supplied = await request(app)
      .get('/api/health')
      .set('X-Request-Id', 'phase8-test-01')
      .expect(200);
    assert.match(supplied.headers['x-request-id'], /^[0-9a-f-]{36}$/);
    assert.notEqual(supplied.headers['x-request-id'], 'phase8-test-01');
    const generated = await request(app)
      .get('/api/health')
      .set('X-Request-Id', 'bad id with spaces')
      .expect(200);
    assert.match(generated.headers['x-request-id'], /^[0-9a-f-]{36}$/);
    assert.notEqual(generated.headers['x-request-id'], 'bad id with spaces');
  });

  it('keeps health responses safe and returns a correlation ID on API errors', async () => {
    const response = await request(app).get('/api/not-a-real-phase8-route').expect(404);
    assert.equal(response.body.message, 'API route not found');
    assert.match(response.headers['x-request-id'], /^[0-9a-f-]{36}$/);
    assert.equal(JSON.stringify(response.body).includes('MONGODB_URI'), false);
    assert.equal(JSON.stringify(response.body).includes('JWT_SECRET'), false);
  });
});

describe('P0 Atlas integration', { concurrency: false }, () => {
  it('sorts list resources server-side and rejects unsafe sort parameters', async () => {
    const customers = await Customer.create([
      { name: 'Sort Customer Charlie', phone: '9000010001', stateCode: '23' },
      { name: 'Sort Customer Alpha', phone: '9000010002', stateCode: '23' },
      { name: 'Sort Customer Bravo', phone: '9000010003', stateCode: '23' },
    ]);
    const products = await Product.create([
      {
        name: 'Sort Product Low',
        sku: 'IT-SORT-LOW',
        price: 10,
        gstRate: 5,
        stock: 20,
        reorderLevel: 1,
      },
      {
        name: 'Sort Product High',
        sku: 'IT-SORT-HIGH',
        price: 90,
        gstRate: 5,
        stock: 30,
        reorderLevel: 1,
      },
    ]);
    const customerList = await request(app)
      .get('/api/customers?q=Sort%20Customer&sortBy=name&sortOrder=asc&limit=2&page=1')
      .set(auth(adminToken))
      .expect(200);
    assert.deepEqual(
      (customerList.body.data as Array<{ name: string }>).map((item) => item.name),
      ['Sort Customer Alpha', 'Sort Customer Bravo'],
    );
    const customerPageTwo = await request(app)
      .get('/api/customers?q=Sort%20Customer&sortBy=name&sortOrder=asc&limit=2&page=2')
      .set(auth(adminToken))
      .expect(200);
    assert.deepEqual(
      (customerPageTwo.body.data as Array<{ name: string }>).map((item) => item.name),
      ['Sort Customer Charlie'],
    );
    const productList = await request(app)
      .get('/api/products?sortBy=price&sortOrder=desc&limit=2')
      .set(auth(adminToken))
      .expect(200);
    assert.deepEqual(
      (productList.body.data as Array<{ sku: string }>).slice(0, 2).map((item) => item.sku),
      ['IT-SORT-HIGH', 'IT-SORT-LOW'],
    );
    const inventoryList = await request(app)
      .get('/api/inventory?sortBy=stock&sortOrder=asc&limit=2')
      .set(auth(adminToken))
      .expect(200);
    assert.equal((inventoryList.body.data as Array<{ sku: string }>)[0].sku, 'IT-SORT-LOW');
    const orderOne = (
      await postOrder(adminToken, customers[0].id, [{ product: products[0].id, quantity: 1 }])
    ).body;
    const orderTwo = (
      await postOrder(adminToken, customers[0].id, [{ product: products[1].id, quantity: 1 }])
    ).body;
    const orderList = await request(app)
      .get('/api/orders?sortBy=total&sortOrder=desc&limit=2')
      .set(auth(adminToken))
      .expect(200);
    assert.equal((orderList.body.data as Array<{ _id: string }>)[0]._id, orderTwo._id);
    await request(app)
      .post(`/api/orders/${orderOne._id}/confirm`)
      .set(auth(adminToken))
      .expect(200);
    await request(app)
      .post(`/api/orders/${orderOne._id}/invoice`)
      .set(auth(adminToken))
      .expect(201);
    await request(app)
      .post(`/api/orders/${orderTwo._id}/confirm`)
      .set(auth(adminToken))
      .expect(200);
    await request(app)
      .post(`/api/orders/${orderTwo._id}/invoice`)
      .set(auth(adminToken))
      .expect(201);
    const invoiceList = await request(app)
      .get('/api/invoices?sortBy=total&sortOrder=desc&limit=2')
      .set(auth(adminToken))
      .expect(200);
    const invoiceTotals = invoiceList.body.data as Array<{ total: number }>;
    assert.equal(invoiceTotals[0].total > invoiceTotals[1].total, true);
    await request(app).get('/api/customers?sortBy=notAllowed').set(auth(adminToken)).expect(400);
    await request(app)
      .get('/api/products?sortBy=price&sortOrder=sideways')
      .set(auth(adminToken))
      .expect(400);
  });
  it('authenticates both roles and enforces Admin-only cancellation', async () => {
    assert.ok(adminToken);
    assert.ok(salesToken);
    const customer = await Customer.create({
      name: 'RBAC Customer',
      phone: '9000000001',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'RBAC Product',
      sku: 'IT-RBAC',
      unit: 'Pcs',
      price: 100,
      gstRate: 18,
      stock: 2,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }]))
      .body;
    await request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)).expect(200);
    await request(app).post(`/api/orders/${order._id}/cancel`).set(auth(salesToken)).expect(403);
  });
  it('rejects direct stock changes', async () => {
    const product = await Product.create({
      name: 'Stock Guard',
      sku: 'IT-STOCK',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 4,
      reorderLevel: 1,
    });
    await request(app)
      .patch(`/api/products/${product.id}`)
      .set(auth(adminToken))
      .send({ stock: 999 })
      .expect(400);
    assert.equal((await Product.findById(product.id))!.stock, 4);
  });
  it('confirms an order and creates only sale ledger entries', async () => {
    const customer = await Customer.create({
      name: 'MP Buyer',
      phone: '9000000002',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'GST Product',
      sku: 'IT-GST',
      unit: 'Pcs',
      price: 100,
      gstRate: 18,
      stock: 3,
      reorderLevel: 1,
    });
    const created = (
      await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }])
    ).body;
    const confirmed = await request(app)
      .post('/api/orders/' + created._id + '/confirm')
      .set(auth(adminToken))
      .expect(200);
    assert.match(confirmed.body.orderNumber, /^SO-\d{4}-\d{4}$/);
    assert.equal(confirmed.body.status, 'confirmed');
    assert.equal(await Invoice.countDocuments({ order: created._id }), 0);
    assert.equal((await Product.findById(product.id))!.stock, 2);
    assert.equal(
      await StockLedger.countDocuments({ order: created._id, reason: 'Order confirmed' }),
      1,
    );
  });
  it('uses IGST for an interstate order', async () => {
    const customer = await Customer.create({
      name: 'Interstate Buyer',
      phone: '9000000003',
      stateCode: '29',
    });
    const product = await Product.create({
      name: 'IGST Product',
      sku: 'IT-IGST',
      unit: 'Pcs',
      price: 99.99,
      gstRate: 18,
      stock: 2,
      reorderLevel: 1,
    });
    const order = (
      await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }], '29')
    ).body;
    await request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)).expect(200);
    await request(app)
      .post('/api/orders/' + order._id + '/invoice')
      .set(auth(adminToken))
      .expect(201);
    const invoice = await Invoice.findOne({ order: order._id });
    assert.equal(invoice!.cgst, 0);
    assert.equal(invoice!.sgst, 0);
    assert.equal(invoice!.igst, 18);
  });
  it('rejects insufficient stock and rolls back all transaction effects', async () => {
    const customer = await Customer.create({
      name: 'Rollback Buyer',
      phone: '9000000004',
      stateCode: '23',
    });
    const p1 = await Product.create({
      name: 'Rollback One',
      sku: 'IT-ROLL-1',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 5,
      reorderLevel: 1,
    });
    const p2 = await Product.create({
      name: 'Rollback Two',
      sku: 'IT-ROLL-2',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 0,
      reorderLevel: 1,
    });
    const order = (
      await postOrder(adminToken, customer.id, [
        { product: p1.id, quantity: 1 },
        { product: p2.id, quantity: 1 },
      ])
    ).body;
    await request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)).expect(409);
    assert.equal((await Order.findById(order._id))!.status, 'draft');
    assert.equal((await Product.findById(p1.id))!.stock, 5);
    assert.equal(await StockLedger.countDocuments({ order: order._id }), 0);
    assert.equal(await Invoice.countDocuments({ order: order._id }), 0);
  });
  it('allows only one concurrent confirmation and prevents duplicate confirmation', async () => {
    const customer = await Customer.create({
      name: 'Concurrent Buyer',
      phone: '9000000005',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Concurrent Product',
      sku: 'IT-CONCURRENT',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 1,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }]))
      .body;
    const results = await Promise.all([
      request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)),
      request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)),
    ]);
    assert.equal(results.filter((x: Response) => x.status === 200).length, 1);
    assert.equal(results.filter((x: Response) => x.status === 409).length, 1);
    assert.equal((await Product.findById(product.id))!.stock, 0);
    assert.equal(await Invoice.countDocuments({ order: order._id }), 0);
    assert.equal(
      (await request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken))).status,
      409,
    );
  });
  it('cancels a confirmed order only as Admin and restores stock exactly once', async () => {
    const customer = await Customer.create({
      name: 'Cancel Buyer',
      phone: '9000000006',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Cancel Product',
      sku: 'IT-CANCEL',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 10,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 4 }]))
      .body;
    await request(app)
      .post('/api/orders/' + order._id + '/confirm')
      .set(auth(adminToken))
      .expect(200);
    assert.equal((await Product.findById(product.id))!.stock, 6);
    assert.equal(
      await StockLedger.countDocuments({ order: order._id, reason: 'Order confirmed' }),
      1,
    );
    await request(app)
      .post('/api/orders/' + order._id + '/cancel')
      .set(auth(salesToken))
      .expect(403);
    await request(app)
      .post('/api/orders/' + order._id + '/cancel')
      .set(auth(adminToken))
      .expect(200);
    assert.equal((await Order.findById(order._id))!.status, 'cancelled');
    assert.equal((await Product.findById(product.id))!.stock, 10);
    assert.equal(
      await StockLedger.countDocuments({ order: order._id, reason: 'Order cancelled' }),
      1,
    );
    await request(app)
      .post('/api/orders/' + order._id + '/cancel')
      .set(auth(adminToken))
      .expect(409);
    assert.equal((await Product.findById(product.id))!.stock, 10);
    assert.equal(
      await StockLedger.countDocuments({ order: order._id, reason: 'Order cancelled' }),
      1,
    );
  });
  it('cancels a draft without restoring stock', async () => {
    const customer = await Customer.create({
      name: 'Draft Cancel Buyer',
      phone: '9000000008',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Draft Cancel Product',
      sku: 'IT-DRAFT-CANCEL',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 10,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 2 }]))
      .body;
    await request(app)
      .post('/api/orders/' + order._id + '/cancel')
      .set(auth(adminToken))
      .expect(200);
    assert.equal((await Order.findById(order._id))!.status, 'cancelled');
    assert.equal((await Product.findById(product.id))!.stock, 10);
    assert.equal(await StockLedger.countDocuments({ order: order._id }), 0);
  });
  it('serializes concurrent invoice generation and cancellation', async () => {
    const customer = await Customer.create({
      name: 'Race Buyer',
      phone: '9000000010',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Race Product',
      sku: 'IT-RACE',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 4,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }]))
      .body;
    await request(app)
      .post('/api/orders/' + order._id + '/confirm')
      .set(auth(adminToken))
      .expect(200);
    const results = await Promise.all([
      request(app)
        .post('/api/orders/' + order._id + '/invoice')
        .set(auth(adminToken)),
      request(app)
        .post('/api/orders/' + order._id + '/cancel')
        .set(auth(adminToken)),
    ]);
    assert.equal(results.filter((x: Response) => [201, 200].includes(x.status)).length, 1);
    assert.equal(results.filter((x: Response) => x.status === 409).length, 1);
    const final = await Order.findById(order._id);
    assert.ok(['invoiced', 'cancelled'].includes(final!.status));
    assert.ok((await Invoice.countDocuments({ order: order._id })) <= 1);
  });
  it('generates an invoice from a confirmed order once and rejects duplicate generation', async () => {
    const customer = await Customer.create({
      name: 'Invoice Buyer',
      phone: '9000000009',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Invoice Product',
      sku: 'IT-INVOICE',
      unit: 'Pcs',
      price: 100,
      gstRate: 18,
      stock: 2,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }]))
      .body;
    await request(app)
      .post('/api/orders/' + order._id + '/confirm')
      .set(auth(adminToken))
      .expect(200);
    const invoiced = await request(app)
      .post('/api/orders/' + order._id + '/invoice')
      .set(auth(adminToken))
      .expect(201);
    assert.match(invoiced.body.invoiceNumber, /^INV-\d{4}-\d{4}$/);
    assert.equal((await Order.findById(order._id))!.status, 'invoiced');
    assert.match(
      (await Invoice.findOne({ order: order._id }))!.invoiceNumber!,
      /^INV-\d{4}-\d{4}$/,
    );
    await request(app)
      .post('/api/orders/' + order._id + '/invoice')
      .set(auth(adminToken))
      .expect(409);
    await request(app)
      .post('/api/orders/' + order._id + '/cancel')
      .set(auth(adminToken))
      .expect(409);
  });
  it('returns all inventory by default and only low stock when requested', async () => {
    const normal = await Product.create({
      name: 'Normal Inventory',
      sku: 'IT-INV-NORMAL',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 20,
      reorderLevel: 2,
    });
    const low = await Product.create({
      name: 'Low Inventory',
      sku: 'IT-INV-LOW',
      unit: 'Pcs',
      price: 100,
      gstRate: 5,
      stock: 1,
      reorderLevel: 2,
    });
    const all = await request(app)
      .get('/api/inventory?limit=100')
      .set(auth(adminToken))
      .expect(200);
    assert.ok(all.body.data.some((x: IdRecord) => x._id === normal.id));
    assert.ok(all.body.data.some((x: IdRecord) => x._id === low.id));
    const filtered = await request(app)
      .get('/api/inventory?limit=100&lowStock=true')
      .set(auth(adminToken))
      .expect(200);
    assert.equal(
      filtered.body.data.some((x: IdRecord) => x._id === normal.id),
      false,
    );
    assert.equal(
      filtered.body.data.some((x: IdRecord) => x._id === low.id),
      true,
    );
  });
  it('creates opening stock and ledger atomically through the API', async () => {
    const result = await request(app)
      .post('/api/products')
      .set(auth(adminToken))
      .send({
        name: 'Opening Stock Product',
        sku: 'IT-OPENING',
        unit: 'Pcs',
        price: 100,
        gstRate: 5,
        openingStock: 50,
        reorderLevel: 5,
      })
      .expect(201);
    assert.equal(result.body.stock, 50);
    const entry = await StockLedger.findOne({ product: result.body._id, reason: 'Opening stock' });
    assert.equal(entry!.change, 50);
    assert.equal(entry!.balance, 50);
  });
  it('generates unique sequential numbers under concurrent confirmations', async () => {
    const customer = await Customer.create({
      name: 'Number Buyer',
      phone: '9000000007',
      stateCode: '23',
    });
    const products = await Promise.all(
      [1, 2, 3].map((i) =>
        Product.create({
          name: 'Number Product ' + i,
          sku: 'IT-NUM-' + i,
          unit: 'Pcs',
          price: 100,
          gstRate: 5,
          stock: 1,
          reorderLevel: 0,
        }),
      ),
    );
    const orders = [];
    for (const product of products)
      orders.push(
        (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }])).body,
      );
    const results = await Promise.all(
      orders.map((order) =>
        request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)).expect(200),
      ),
    );
    const orderNumbers = results.map((r: Response) => (r.body as OrderNumberRecord).orderNumber);
    assert.equal(new Set(orderNumbers).size, 3);
    const invoices = await Promise.all(
      orders.map((order) =>
        request(app)
          .post('/api/orders/' + order._id + '/invoice')
          .set(auth(adminToken))
          .expect(201),
      ),
    );
    assert.equal(new Set(invoices.map((r: Response) => (r.body as IdRecord)._id)).size, 3);
    assert.equal(
      new Set(
        (await Invoice.find({ order: { $in: orders.map((o) => o._id) } })).map(
          (x: InvoiceNumberRecord) => x.invoiceNumber,
        ),
      ).size,
      3,
    );
  });
});
describe('P2 authentication regression', { concurrency: false }, () => {
  it('returns 401 when a valid JWT references a deleted user', async () => {
    const user = await User.create({
      name: 'Stale User',
      email: 'stale-user@shreetraders.in',
      passwordHash: await bcrypt.hash('Admin@123', 4),
      role: 'admin',
    });
    const cookie = (
      await request(app).post('/api/auth/login').send({ email: user.email, password: 'Admin@123' })
    ).headers['set-cookie']?.[0]?.split(';')[0] as string;
    await User.deleteOne({ _id: user._id });
    const response = await request(app).get('/api/auth/me').set(auth(cookie));
    assert.equal(response.status, 401);
    assert.equal(response.body.message, 'Invalid or expired session');
  });

  it('uses HttpOnly cookies and invalidates sessions on logout', async () => {
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: 'integration-admin@shreetraders.in', password: 'Admin@123' });
    const cookie = loginResponse.headers['set-cookie']?.[0] || '';
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Path=\/api/);
    assert.equal(loginResponse.body.token, undefined);
    await request(app)
      .post('/api/auth/logout')
      .set({ Cookie: cookie.split(';')[0] })
      .expect(204);
    await request(app)
      .get('/api/auth/me')
      .set({ Cookie: cookie.split(';')[0] })
      .expect(401);
    const replacement = await request(app)
      .post('/api/auth/login')
      .send({ email: 'integration-admin@shreetraders.in', password: 'Admin@123' });
    adminToken = replacement.headers['set-cookie']?.[0]?.split(';')[0] || '';
    assert.ok(adminToken);
  });

  it('rejects untrusted origins for authentication mutations', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://attacker.example')
      .send({ email: 'integration-admin@shreetraders.in', password: 'Admin@123' });
    assert.equal(response.status, 403);
    assert.equal(response.body.message, 'Untrusted request origin');
  });

  it('rejects malformed and disabled sessions without exposing authentication details', async () => {
    await request(app).get('/api/auth/me').set(auth('st_session=not-a-jwt')).expect(401);
    await request(app).get('/api/auth/me').set(auth('st_session=%E0%A4%A')).expect(401);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${adminToken}`).expect(401);
    const user = await User.create({
      name: 'Disabled User',
      email: 'disabled-user@shreetraders.in',
      passwordHash: await bcrypt.hash('Admin@123', 4),
      role: 'sales',
    });
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Admin@123' })
      .expect(200);
    const cookie = loginResponse.headers['set-cookie']?.[0]?.split(';')[0] || '';
    await User.updateOne({ _id: user._id }, { $set: { active: false } });
    const response = await request(app).get('/api/auth/me').set(auth(cookie));
    assert.equal(response.status, 401);
    await User.deleteOne({ _id: user._id });
  });

  it('returns a consistent JSON response for unknown API routes', async () => {
    const response = await request(app).get('/api/not-a-real-route');
    assert.equal(response.status, 404);
    assert.deepEqual(response.body, { message: 'API route not found' });
  });
});

describe('P1 backend integration', { concurrency: false }, () => {
  it('supports customer and product details, partial customer updates, and protected references', async () => {
    const customer = await Customer.create({
      name: 'P1 Customer',
      phone: '9000000091',
      stateCode: '23',
    });
    const detail = await request(app)
      .get(`/api/customers/${customer.id}`)
      .set(auth(adminToken))
      .expect(200);
    assert.equal(detail.body.name, 'P1 Customer');
    const updated = await request(app)
      .patch(`/api/customers/${customer.id}`)
      .set(auth(adminToken))
      .send({ name: 'P1 Updated' })
      .expect(200);
    assert.equal(updated.body.name, 'P1 Updated');
    const product = await Product.create({
      name: 'P1 Product',
      sku: 'IT-P1-PRODUCT',
      price: 100,
      gstRate: 5,
      stock: 4,
      reorderLevel: 2,
    });
    assert.equal(
      (await request(app).get(`/api/products/${product.id}`).set(auth(adminToken)).expect(200)).body
        .sku,
      'IT-P1-PRODUCT',
    );
    await request(app)
      .post(
        `/api/orders/${(await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }])).body._id}/confirm`,
      )
      .set(auth(adminToken))
      .expect(200);
    await request(app).delete(`/api/customers/${customer.id}`).set(auth(adminToken)).expect(409);
    await request(app).delete(`/api/products/${product.id}`).set(auth(adminToken)).expect(409);
  });
  it('edits only draft orders, filters status, and paginates a running ledger', async () => {
    const customer = await Customer.create({
      name: 'P1 Draft Customer',
      phone: '9000000092',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'P1 Ledger Product',
      sku: 'IT-P1-LEDGER',
      price: 100,
      gstRate: 5,
      stock: 5,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }]))
      .body;
    const edited = await request(app)
      .patch(`/api/orders/${order._id}`)
      .set(auth(adminToken))
      .send({
        customer: customer.id,
        placeOfSupply: '23',
        lines: [{ product: product.id, quantity: 2 }],
      })
      .expect(200);
    assert.equal(edited.body.lines[0].quantity, 2);
    await request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)).expect(200);
    await request(app)
      .patch(`/api/orders/${order._id}`)
      .set(auth(adminToken))
      .send({
        customer: customer.id,
        placeOfSupply: '23',
        lines: [{ product: product.id, quantity: 1 }],
      })
      .expect(409);
    assert.equal(
      (
        await request(app).get('/api/orders?status=confirmed').set(auth(adminToken)).expect(200)
      ).body.data.some((x: IdRecord) => x._id === order._id),
      true,
    );
    const ledger = await request(app)
      .get(`/api/inventory/${product.id}/ledger?page=1&limit=1`)
      .set(auth(adminToken))
      .expect(200);
    assert.equal(ledger.body.total, 1);
    assert.equal(ledger.body.data[0].runningBalance, -2);
  });
  it('stores immutable invoice snapshots and amount in words', async () => {
    const customer = await Customer.create({
      name: 'Snapshot Buyer',
      phone: '9000000093',
      stateCode: '23',
      address: 'Original Address',
    });
    const product = await Product.create({
      name: 'Snapshot Product',
      sku: 'IT-P1-SNAPSHOT',
      price: 100,
      gstRate: 5,
      stock: 2,
      reorderLevel: 1,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }]))
      .body;
    await request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)).expect(200);
    await request(app).post(`/api/orders/${order._id}/invoice`).set(auth(adminToken)).expect(201);
    await Customer.updateOne(
      { _id: customer.id },
      { $set: { name: 'Changed Buyer', address: 'Changed Address' } },
    );
    const invoice = await Invoice.findOne({ order: order._id });
    assert.equal(invoice!.buyer!.name, 'Snapshot Buyer');
    assert.equal(invoice!.buyer!.address, 'Original Address');
    assert.match(invoice!.amountInWords!, /Rupees/);
    const detail = await request(app)
      .get(`/api/invoices/${invoice!.id}`)
      .set(auth(adminToken))
      .expect(200);
    assert.equal(detail.body.items[0].sku, 'IT-P1-SNAPSHOT');
  });
  it('rejects duplicate product SKUs with 409 and blocks Sales activation changes', async () => {
    await Product.create({
      name: 'SKU One',
      sku: 'IT-P1-UNIQUE',
      price: 10,
      gstRate: 0,
      stock: 1,
      reorderLevel: 0,
    });
    const result = await request(app)
      .post('/api/products')
      .set(auth(adminToken))
      .send({ name: 'SKU Two', sku: 'IT-P1-UNIQUE', price: 11, gstRate: 0, reorderLevel: 0 });
    assert.equal(result.status, 409);
    const customer = await Customer.create({
      name: 'Activation Guard',
      phone: '9000000095',
      stateCode: '23',
    });
    await request(app)
      .patch(`/api/customers/${customer.id}`)
      .set(auth(salesToken))
      .send({ active: false })
      .expect(403);
    await request(app).delete(`/api/customers/${customer.id}`).set(auth(salesToken)).expect(403);
  });
  it('hides inactive records and preserves filtered ledger balances', async () => {
    const customer = await Customer.create({
      name: 'Inactive Customer',
      phone: '9000000096',
      stateCode: '23',
      active: false,
    });
    const product = await Product.create({
      name: 'Inactive Product',
      sku: 'IT-P1-INACTIVE',
      price: 10,
      gstRate: 0,
      stock: 3,
      reorderLevel: 1,
      active: false,
    });
    assert.equal(
      (await request(app).get('/api/customers?limit=100').set(auth(adminToken))).body.data.some(
        (item: IdRecord) => item._id === customer.id,
      ),
      false,
    );
    assert.equal(
      (await request(app).get('/api/products?limit=100').set(auth(adminToken))).body.data.some(
        (item: IdRecord) => item._id === product.id,
      ),
      false,
    );
    await request(app)
      .post('/api/orders')
      .set(auth(adminToken))
      .send({
        customer: customer.id,
        placeOfSupply: '23',
        lines: [{ product: product.id, quantity: 1 }],
      })
      .expect(400);
    const active = await Product.create({
      name: 'Filtered Ledger',
      sku: 'IT-P1-FILTER',
      price: 10,
      gstRate: 0,
      stock: 4,
      reorderLevel: 1,
    });
    await StockLedger.create([
      { product: active.id, change: 5, balance: 5, reason: 'Opening stock' },
      { product: active.id, change: -1, balance: 4, reason: 'Order confirmed' },
    ]);
    const filtered = await request(app)
      .get(`/api/inventory/${active.id}/ledger?reason=Order%20confirmed`)
      .set(auth(adminToken))
      .expect(200);
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.data[0].runningBalance, 4);
  });
  it('returns the created invoice and handles competing orders atomically', async () => {
    const customer = await Customer.create({
      name: 'Competing Buyer',
      phone: '9000000097',
      stateCode: '23',
    });
    const product = await Product.create({
      name: 'Competing Stock',
      sku: 'IT-P1-COMPETE',
      price: 100,
      gstRate: 5,
      stock: 1,
      reorderLevel: 0,
    });
    const orders = await Promise.all(
      [1, 2].map(() => postOrder(adminToken, customer.id, [{ product: product.id, quantity: 1 }])),
    );
    const results = await Promise.all(
      orders.map((order) =>
        request(app).post(`/api/orders/${order.body._id}/confirm`).set(auth(adminToken)),
      ),
    );
    assert.equal(results.filter((result) => result.status === 200).length, 1);
    assert.equal(results.filter((result) => result.status === 409).length, 1);
    assert.equal((await Product.findById(product.id))!.stock, 0);
    assert.equal(
      await StockLedger.countDocuments({ product: product.id, reason: 'Order confirmed' }),
      1,
    );
    const winner = results.find((result) => result.status === 200)!;
    const invoice = await request(app)
      .post(`/api/orders/${winner.body._id}/invoice`)
      .set(auth(adminToken))
      .expect(201);
    assert.match(invoice.body.invoiceNumber, /^INV-/);
    assert.equal(invoice.body.order, winner.body._id);
  });
  it('supports compound counter years and concurrent numbering independently', async () => {
    await Counter.deleteMany({ name: { $in: ['index-test-order', 'index-test-invoice'] } });
    const issue = async (name: string, year: number) =>
      Promise.all(
        Array.from({ length: 4 }, () =>
          Counter.findOneAndUpdate(
            { name, year },
            { $inc: { value: 1 } },
            { upsert: true, returnDocument: 'after' },
          ),
        ),
      );
    const [orders, invoices] = await Promise.all([
      issue('index-test-order', 2026),
      issue('index-test-invoice', 2027),
    ]);
    assert.equal((await Counter.findOne({ name: 'index-test-order', year: 2026 }))!.value, 4);
    assert.equal((await Counter.findOne({ name: 'index-test-invoice', year: 2027 }))!.value, 4);
    assert.equal(orders.length, 4);
    assert.equal(invoices.length, 4);
    assert.equal(await Counter.countDocuments({ name: 'index-test-order' }), 1);
    assert.equal(await Counter.countDocuments({ name: 'index-test-invoice' }), 1);
  });
});
describe('P1 dashboard integration', { concurrency: false }, () => {
  it('returns current-month sales, status counts, top products and low stock', async () => {
    const customer = await Customer.create({
      name: 'Dashboard Buyer',
      phone: '9000000094',
      stateCode: '23',
    });
    const low = await Product.create({
      name: 'Dashboard Low',
      sku: 'IT-P1-DASH-LOW',
      price: 100,
      gstRate: 5,
      stock: 1,
      reorderLevel: 2,
    });
    const order = (await postOrder(adminToken, customer.id, [{ product: low.id, quantity: 1 }]))
      .body;
    await request(app).post(`/api/orders/${order._id}/confirm`).set(auth(adminToken)).expect(200);
    const dashboard = await request(app).get('/api/dashboard').set(auth(adminToken)).expect(200);
    assert.ok(dashboard.body.orderCounts.confirmed >= 1);
    assert.ok(dashboard.body.lowStock.some((item: IdRecord) => item._id === low.id));
    assert.ok(dashboard.body.topProducts.length >= 1);
    assert.ok(dashboard.body.revenue >= 105);
  });
});
