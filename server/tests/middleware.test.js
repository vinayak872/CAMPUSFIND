const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { app } = require('../server');
const validateObjectId = require('../middleware/validateObjectId');
const requireDatabase = require('../middleware/dbCheckMiddleware');
const { notFound, errorHandler } = require('../middleware/errorMiddleware');
const AppError = require('../utils/AppError');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('validateObjectId allows valid ObjectId and rejects malformed IDs with 400', () => {
  const middleware = validateObjectId('id');

  let passedError = null;
  middleware(
    { params: { id: new mongoose.Types.ObjectId().toString() } },
    {},
    (err) => {
      passedError = err || null;
    }
  );
  assert.equal(passedError, null);

  let invalidError = null;
  middleware({ params: { id: 'not-a-valid-id' } }, {}, (err) => {
    invalidError = err;
  });
  assert.ok(invalidError instanceof AppError);
  assert.equal(invalidError.statusCode, 400);
});

test('requireDatabase returns 503 when MongoDB is not connected', () => {
  let forwardedError = null;
  requireDatabase({}, {}, (err) => {
    forwardedError = err;
  });
  assert.ok(forwardedError instanceof AppError);
  assert.equal(forwardedError.statusCode, 503);
});

test('errorHandler maps CastError, ValidationError, duplicate key, JWT, and AppError', () => {
  // CastError -> 400
  const castRes = createMockRes();
  errorHandler(
    { name: 'CastError', path: '_id', value: 'bad123' },
    {},
    castRes,
    () => {}
  );
  assert.equal(castRes.statusCode, 400);
  assert.equal(castRes.body.success, false);

  // ValidationError -> 400
  const validationRes = createMockRes();
  errorHandler(
    {
      name: 'ValidationError',
      errors: { title: { path: 'title', message: 'Title is required' } },
    },
    {},
    validationRes,
    () => {}
  );
  assert.equal(validationRes.statusCode, 400);
  assert.equal(validationRes.body.message, 'Title is required');

  // Duplicate key -> 409
  const dupRes = createMockRes();
  errorHandler(
    { code: 11000, keyValue: { email: 'test@campus.edu' } },
    {},
    dupRes,
    () => {}
  );
  assert.equal(dupRes.statusCode, 409);

  // JWT Error -> 401
  const jwtRes = createMockRes();
  errorHandler({ name: 'TokenExpiredError' }, {}, jwtRes, () => {});
  assert.equal(jwtRes.statusCode, 401);

  // AppError -> custom status
  const appRes = createMockRes();
  errorHandler(new AppError('Forbidden action', 403), {}, appRes, () => {});
  assert.equal(appRes.statusCode, 403);
  assert.equal(appRes.body.message, 'Forbidden action');

  // notFound -> 404
  let notFoundErr = null;
  notFound({ method: 'GET', originalUrl: '/api/unknown' }, {}, (err) => {
    notFoundErr = err;
  });
  assert.equal(notFoundErr.statusCode, 404);
});

test('Express app serves /api/health (200), unknown routes (404), and invalid JSON (400)', async () => {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthJson = await healthRes.json();
    assert.equal(healthRes.status, 200);
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.status, 'ok');
    assert.ok('database' in healthJson);

    const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
    const notFoundJson = await notFoundRes.json();
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundJson.success, false);

    const badJsonRes = await fetch(`${baseUrl}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken": ',
    });
    const badJsonBody = await badJsonRes.json();
    assert.equal(badJsonRes.status, 400);
    assert.equal(badJsonBody.success, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
