const { describe, it, before, after, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { app } = require('../server');
const db = require('../config/db');
const User = require('../models/User');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');

/**
 * Creates a Mongoose-like thenable query object supporting optional .select().
 */
function makeQueryResult(resolver) {
  return {
    select() {
      return resolver();
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve(resolver()).then(onFulfilled, onRejected);
    },
  };
}

describe('Authentication API (/api/auth)', () => {
  let server;
  let baseUrl;
  let usersStore = [];
  let originalJwtSecret;
  let originalNodeEnv;

  before(async () => {
    originalJwtSecret = process.env.JWT_SECRET;
    originalNodeEnv = process.env.NODE_ENV;
    process.env.JWT_SECRET = 'test-only-secret-for-auth-suite';
    process.env.NODE_ENV = 'test';

    // Mock DB connectivity and User persistence for isolated HTTP testing
    mock.method(db, 'isDatabaseConnected', () => true);

    mock.method(User, 'findOne', (query) =>
      makeQueryResult(() => {
        const match = usersStore.find((u) => u.email === query.email) || null;
        return match;
      })
    );

    mock.method(User, 'create', async ({ name, email, password }) => {
      const doc = new User({ name, email, password });
      await doc.validate();
      const salt = await bcrypt.genSalt(10);
      doc.password = await bcrypt.hash(password, salt);
      usersStore.push(doc);
      return doc;
    });

    mock.method(User, 'findById', (id) =>
      makeQueryResult(() => {
        const match = usersStore.find((u) => String(u._id) === String(id)) || null;
        return match;
      })
    );

    server = await new Promise((resolve) => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    mock.restoreAll();
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(() => {
    usersStore = [];
  });

  it('registers a new user, normalizes email, hashes password, and omits password from response', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '  Priya Nair  ',
        email: '  Priya.Nair@Campus.EDU ',
        password: 'StrongPassword123',
      }),
    });

    const data = await res.json();

    assert.equal(res.status, 201);
    assert.equal(data.success, true);
    assert.ok(data.token, 'JWT token should be returned');
    assert.equal(data.user.name, 'Priya Nair');
    assert.equal(data.user.email, 'priya.nair@campus.edu');
    assert.equal(data.user.password, undefined);

    assert.equal(usersStore.length, 1);
    assert.notEqual(usersStore[0].password, 'StrongPassword123');
    assert.equal(
      await bcrypt.compare('StrongPassword123', usersStore[0].password),
      true
    );
  });

  it('prevents duplicate email registration with 409 Conflict', async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Priya Nair',
        email: 'priya@campus.edu',
        password: 'StrongPassword123',
      }),
    });

    const duplicateRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Another Student',
        email: 'PRIYA@campus.edu',
        password: 'AnotherPassword123',
      }),
    });

    const data = await duplicateRes.json();
    assert.equal(duplicateRes.status, 409);
    assert.equal(data.success, false);
    assert.match(data.message, /already exists/i);
  });

  it('rejects registration with password shorter than 8 characters (400 Bad Request)', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Rohan Verma',
        email: 'rohan@campus.edu',
        password: 'short77',
      }),
    });

    const data = await res.json();
    assert.equal(res.status, 400);
    assert.equal(data.success, false);
    assert.match(data.message, /at least 8|between 8/i);
    assert.equal(usersStore.length, 0);
  });

  it('logs in a registered user with valid credentials and returns JWT without password', async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ananya Rao',
        email: 'ananya@campus.edu',
        password: 'MyCampusPass99',
      }),
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: '  ANANYA@campus.edu ',
        password: 'MyCampusPass99',
      }),
    });

    const data = await loginRes.json();
    assert.equal(loginRes.status, 200);
    assert.equal(data.success, true);
    assert.ok(data.token);
    assert.equal(data.user.email, 'ananya@campus.edu');
    assert.equal(data.user.password, undefined);
  });

  it('rejects login with incorrect password or unknown email using generic 401 message', async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ananya Rao',
        email: 'ananya@campus.edu',
        password: 'MyCampusPass99',
      }),
    });

    const wrongPassRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'ananya@campus.edu',
        password: 'WrongPassword1',
      }),
    });
    const wrongPassData = await wrongPassRes.json();
    assert.equal(wrongPassRes.status, 401);
    assert.equal(wrongPassData.success, false);
    assert.equal(wrongPassData.message, 'Invalid email or password');

    const unknownUserRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nobody@campus.edu',
        password: 'MyCampusPass99',
      }),
    });
    const unknownUserData = await unknownUserRes.json();
    assert.equal(unknownUserRes.status, 401);
    assert.equal(unknownUserData.message, 'Invalid email or password');
  });

  it('protects GET /api/auth/me against missing, invalid, and expired tokens and succeeds with valid JWT', async () => {
    // Missing token
    const missingRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(missingRes.status, 401);

    // Invalid token
    const invalidRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: 'Bearer not.a.real.jwt' },
    });
    const invalidData = await invalidRes.json();
    assert.equal(invalidRes.status, 401);
    assert.equal(invalidData.stack, undefined);

    // Expired token
    const expiredToken = jwt.sign(
      { userId: '507f1f77bcf86cd799439011' },
      process.env.JWT_SECRET,
      { expiresIn: '-10s' }
    );
    const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    const expiredData = await expiredRes.json();
    assert.equal(expiredRes.status, 401);
    assert.match(expiredData.message, /expired/i);

    // Valid token after registration
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Kabir Mehta',
        email: 'kabir@campus.edu',
        password: 'KabirPassword8',
      }),
    });
    const regData = await regRes.json();

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    const meData = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meData.success, true);
    assert.equal(meData.user.email, 'kabir@campus.edu');
    assert.equal(meData.user.password, undefined);
  });

  it('rate limiter blocks excessive requests with 429 Too Many Requests', () => {
    const limiter = createRateLimiter({ windowMs: 60000, maxRequests: 2 });
    const req = { ip: '127.0.0.1', baseUrl: '/api/auth', path: '/login' };
    const headers = {};
    const res = {
      set(k, v) {
        headers[k] = v;
      },
    };

    let err1 = null;
    limiter(req, res, (e) => {
      err1 = e || null;
    });
    assert.equal(err1, null);

    let err2 = null;
    limiter(req, res, (e) => {
      err2 = e || null;
    });
    assert.equal(err2, null);

    let err3 = null;
    limiter(req, res, (e) => {
      err3 = e;
    });
    assert.ok(err3);
    assert.equal(err3.statusCode, 429);
    assert.ok(headers['Retry-After']);
  });
});
