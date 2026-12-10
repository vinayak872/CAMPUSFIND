const { describe, it, before, after, beforeEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { app } = require('../server');
const db = require('../config/db');
const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { generateToken } = require('../utils/jwt');

function matchesFilter(doc, filter) {
  for (const [key, value] of Object.entries(filter)) {
    if (key === '$or') {
      const matchedOr = value.some((clause) => matchesFilter(doc, clause));
      if (!matchedOr) return false;
      continue;
    }

    const fieldValue = doc[key];
    if (value instanceof RegExp) {
      if (!value.test(String(fieldValue || ''))) return false;
    } else {
      const normalizedField = fieldValue?._id ?? fieldValue;
      const normalizedTarget = value?._id ?? value;
      if (String(normalizedField) !== String(normalizedTarget)) return false;
    }
  }
  return true;
}

describe('Items API (/api/items)', () => {
  let server;
  let baseUrl;
  let originalJwtSecret;
  let originalNodeEnv;

  let usersStore = [];
  let itemsStore = [];
  let ownerUser;
  let otherUser;
  let ownerToken;
  let otherToken;

  function hydrateReporter(doc) {
    const user = usersStore.find(
      (u) => String(u._id) === String(doc.reportedBy?._id || doc.reportedBy)
    );
    if (user) {
      doc.reportedBy = user;
    }
    return doc;
  }

  function attachItemMethods(doc) {
    doc.populate = async () => hydrateReporter(doc);
    doc.save = async () => {
      await doc.validate();
      doc.updatedAt = new Date();
      return doc;
    };
    doc.deleteOne = async () => {
      itemsStore = itemsStore.filter((item) => String(item._id) !== String(doc._id));
      return { deletedCount: 1 };
    };
    return doc;
  }

  before(async () => {
    originalJwtSecret = process.env.JWT_SECRET;
    originalNodeEnv = process.env.NODE_ENV;
    process.env.JWT_SECRET = 'test-only-secret-for-items-suite';
    process.env.NODE_ENV = 'test';

    ownerUser = new User({
      name: 'Riya Patel',
      email: 'riya@campus.edu',
      password: 'hashedPassword123',
    });
    otherUser = new User({
      name: 'Devansh Singh',
      email: 'devansh@campus.edu',
      password: 'hashedPassword456',
    });
    usersStore = [ownerUser, otherUser];

    ownerToken = generateToken(ownerUser._id);
    otherToken = generateToken(otherUser._id);

    mock.method(db, 'isDatabaseConnected', () => true);

    mock.method(Claim, 'deleteMany', async () => ({ deletedCount: 0 }));

    mock.method(User, 'findById', async (id) => {
      return usersStore.find((u) => String(u._id) === String(id)) || null;
    });

    mock.method(Item, 'create', async (payload) => {
      const now = new Date();
      const doc = new Item({
        ...payload,
        createdAt: now,
        updatedAt: now,
      });
      await doc.validate();
      attachItemMethods(doc);
      itemsStore.push(doc);
      return doc;
    });

    mock.method(Item, 'find', (filter = {}) => {
      const state = {
        shouldPopulate: false,
        sortSpec: null,
        skipCount: 0,
        limitCount: Infinity,
      };

      const queryObj = {
        populate() {
          state.shouldPopulate = true;
          return queryObj;
        },
        sort(spec) {
          state.sortSpec = spec;
          return queryObj;
        },
        skip(n) {
          state.skipCount = n;
          return queryObj;
        },
        limit(n) {
          state.limitCount = n;
          return queryObj;
        },
        then(onFulfilled, onRejected) {
          return Promise.resolve().then(() => {
            let results = itemsStore.filter((doc) => matchesFilter(doc, filter));

            if (state.sortSpec) {
              const [[field, dir]] = Object.entries(state.sortSpec);
              results = [...results].sort((a, b) => {
                const diff = new Date(a[field]).getTime() - new Date(b[field]).getTime();
                return dir === -1 ? -diff : diff;
              });
            }

            results = results.slice(
              state.skipCount,
              state.skipCount + state.limitCount
            );

            return results.map((doc) =>
              state.shouldPopulate ? hydrateReporter(doc) : doc
            );
          }).then(onFulfilled, onRejected);
        },
      };

      return queryObj;
    });

    mock.method(Item, 'countDocuments', async (filter = {}) => {
      return itemsStore.filter((doc) => matchesFilter(doc, filter)).length;
    });

    mock.method(Item, 'findById', (id) => {
      let shouldPopulate = false;
      const queryObj = {
        populate() {
          shouldPopulate = true;
          return queryObj;
        },
        then(onFulfilled, onRejected) {
          return Promise.resolve().then(() => {
            const match =
              itemsStore.find((doc) => String(doc._id) === String(id)) || null;
            if (!match) return null;
            return shouldPopulate ? hydrateReporter(match) : match;
          }).then(onFulfilled, onRejected);
        },
      };
      return queryObj;
    });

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
    itemsStore = [];
  });

  it('requires authentication to create, list my-items, update, or delete items', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();

    const createRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(createRes.status, 401);

    const myRes = await fetch(`${baseUrl}/api/items/my-items`);
    assert.equal(myRes.status, 401);

    const patchRes = await fetch(`${baseUrl}/api/items/${fakeId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated Title' }),
    });
    assert.equal(patchRes.status, 401);

    const deleteRes = await fetch(`${baseUrl}/api/items/${fakeId}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 401);
  });

  it('creates an item report for authenticated user, ignores mass-assigned fields, and hides reporter email', async () => {
    const res = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Casio Scientific Calculator',
        description: 'Black fx-991EX calculator with a blue sticker on the back cover.',
        category: 'Electronics',
        color: 'Black',
        location: 'Central Library',
        date: '2026-12-09T10:30:00.000Z',
        type: 'lost',
        // Attempted mass-assignment overrides:
        status: 'recovered',
        reportedBy: otherUser._id.toString(),
      }),
    });

    const data = await res.json();
    assert.equal(res.status, 201);
    assert.equal(data.success, true);
    assert.equal(data.item.title, 'Casio Scientific Calculator');
    assert.equal(data.item.status, 'active');
    assert.equal(String(data.item.reportedBy.id), String(ownerUser._id));
    assert.equal(data.item.reportedBy.name, 'Riya Patel');
    assert.equal(data.item.reportedBy.email, undefined);
  });

  it('rejects invalid categories, campus locations, types, and image URLs with 400', async () => {
    const res = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Lost Keys',
        description: 'Set of two silver dorm keys on a red lanyard.',
        category: 'UnknownCategory',
        color: 'Silver',
        location: 'Downtown Cafe',
        date: '2026-12-09T10:30:00.000Z',
        imageUrl: 'javascript:alert(1)',
        type: 'missing',
      }),
    });

    const data = await res.json();
    assert.equal(res.status, 400);
    assert.equal(data.success, false);
    assert.ok(Array.isArray(data.details));
    assert.ok(data.details.length >= 4);
  });

  it('supports search by title/description, filters, sorting, and pagination on GET /api/items', async () => {
    const payloads = [
      {
        title: 'Blue Denim Wallet',
        description: 'Foldable wallet containing metro pass and library slip.',
        category: 'Wallets',
        color: 'Blue',
        location: 'Main Cafeteria',
        date: '2026-12-07T09:00:00.000Z',
        type: 'lost',
      },
      {
        title: 'Silver Keychain',
        description: 'Two brass keys attached to a blue carabiner clip.',
        category: 'Keys',
        color: 'Silver',
        location: 'Engineering Block',
        date: '2026-12-08T09:00:00.000Z',
        type: 'found',
      },
      {
        title: 'University Student ID Card',
        description: 'Laminated student card found near the second floor printer.',
        category: 'ID Cards',
        color: 'White',
        location: 'Central Library',
        date: '2026-12-09T09:00:00.000Z',
        type: 'found',
      },
    ];

    for (const body of payloads) {
      await fetch(`${baseUrl}/api/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify(body),
      });
    }

    // Search in description ("carabiner")
    const searchRes = await fetch(`${baseUrl}/api/items?search=carabiner`);
    const searchData = await searchRes.json();
    assert.equal(searchRes.status, 200);
    assert.equal(searchData.items.length, 1);
    assert.equal(searchData.items[0].title, 'Silver Keychain');

    // Filter by type & location
    const filterRes = await fetch(
      `${baseUrl}/api/items?type=found&location=${encodeURIComponent('Central Library')}`
    );
    const filterData = await filterRes.json();
    assert.equal(filterRes.status, 200);
    assert.equal(filterData.items.length, 1);
    assert.equal(filterData.items[0].category, 'ID Cards');

    // Pagination + sort by date ascending
    const pageRes = await fetch(
      `${baseUrl}/api/items?sort=date_asc&page=2&limit=2`
    );
    const pageData = await pageRes.json();
    assert.equal(pageRes.status, 200);
    assert.equal(pageData.items.length, 1);
    assert.equal(pageData.items[0].title, 'University Student ID Card');
    assert.equal(pageData.pagination.total, 3);
    assert.equal(pageData.pagination.totalPages, 2);
    assert.equal(pageData.pagination.hasPrevPage, true);
    assert.equal(pageData.pagination.hasNextPage, false);

    // Invalid filter returns 400
    const badFilterRes = await fetch(`${baseUrl}/api/items?category=InvalidCat`);
    assert.equal(badFilterRes.status, 400);
  });

  it('returns only the authenticated user items on GET /api/items/my-items', async () => {
    await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Owner Textbook',
        description: 'Introduction to Algorithms hardcover book with highlights.',
        category: 'Books',
        color: 'White',
        location: 'Central Library',
        date: '2026-12-08T12:00:00.000Z',
        type: 'lost',
      }),
    });

    await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherToken}`,
      },
      body: JSON.stringify({
        title: 'Other Student Umbrella',
        description: 'Compact black umbrella left outside the auditorium.',
        category: 'Accessories',
        color: 'Black',
        location: 'Auditorium',
        date: '2026-12-08T14:00:00.000Z',
        type: 'found',
      }),
    });

    const myRes = await fetch(`${baseUrl}/api/items/my-items`, {
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    const myData = await myRes.json();

    assert.equal(myRes.status, 200);
    assert.equal(myData.items.length, 1);
    assert.equal(myData.items[0].title, 'Owner Textbook');
  });

  it('handles item detail lookup, missing item (404), and invalid MongoDB ID (400)', async () => {
    const createRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Wireless Mouse',
        description: 'Logitech matte gray wireless mouse left in Computer Center.',
        category: 'Electronics',
        color: 'Gray',
        location: 'Computer Center',
        date: '2026-12-09T11:00:00.000Z',
        type: 'found',
      }),
    });
    const { item } = await createRes.json();

    const detailRes = await fetch(`${baseUrl}/api/items/${item.id}`);
    const detailData = await detailRes.json();
    assert.equal(detailRes.status, 200);
    assert.equal(detailData.item.id, item.id);
    assert.equal(detailData.item.reportedBy.name, 'Riya Patel');
    assert.equal(detailData.item.reportedBy.email, undefined);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missingRes = await fetch(`${baseUrl}/api/items/${missingId}`);
    assert.equal(missingRes.status, 404);

    const invalidRes = await fetch(`${baseUrl}/api/items/not-a-mongo-id`);
    assert.equal(invalidRes.status, 400);
  });

  it('enforces ownership on PATCH/DELETE and prevents mass-assignment on updates', async () => {
    const createRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        title: 'Matte Black Earbuds Case',
        description: 'Charging case found near Science Complex bench.',
        category: 'Electronics',
        color: 'Black',
        location: 'Science Complex',
        date: '2026-12-09T08:00:00.000Z',
        type: 'found',
      }),
    });
    const { item } = await createRes.json();

    // Non-owner cannot update
    const forbiddenUpdateRes = await fetch(`${baseUrl}/api/items/${item.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${otherToken}`,
      },
      body: JSON.stringify({ status: 'recovered' }),
    });
    assert.equal(forbiddenUpdateRes.status, 403);

    // Owner update with disallowed field only -> 400
    const disallowedOnlyRes = await fetch(`${baseUrl}/api/items/${item.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({ reportedBy: otherUser._id.toString() }),
    });
    assert.equal(disallowedOnlyRes.status, 400);

    // Owner updates approved fields + attempts reportedBy change (ignored)
    const updateRes = await fetch(`${baseUrl}/api/items/${item.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        status: 'recovered',
        location: 'Student Union',
        reportedBy: otherUser._id.toString(),
      }),
    });
    const updateData = await updateRes.json();
    assert.equal(updateRes.status, 200);
    assert.equal(updateData.item.status, 'recovered');
    assert.equal(updateData.item.location, 'Student Union');
    assert.equal(String(updateData.item.reportedBy.id), String(ownerUser._id));

    // Non-owner cannot delete
    const forbiddenDeleteRes = await fetch(`${baseUrl}/api/items/${item.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(forbiddenDeleteRes.status, 403);

    // Owner can delete
    const deleteRes = await fetch(`${baseUrl}/api/items/${item.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${ownerToken}` },
    });
    assert.equal(deleteRes.status, 200);

    // Item is now gone
    const afterDeleteRes = await fetch(`${baseUrl}/api/items/${item.id}`);
    assert.equal(afterDeleteRes.status, 404);
  });
});
