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
    const rawVal = doc[key]?._id ?? doc[key];
    if (value && typeof value === 'object' && !(value instanceof mongoose.Types.ObjectId)) {
      if ('$in' in value) {
        const allowed = value.$in.map((v) => String(v?._id ?? v));
        if (!allowed.includes(String(rawVal))) return false;
        continue;
      }
      if ('$ne' in value) {
        if (String(rawVal) === String(value.$ne?._id ?? value.$ne)) return false;
        continue;
      }
    }
    if (String(rawVal) !== String(value?._id ?? value)) {
      return false;
    }
  }
  return true;
}

describe('Ownership Claims Workflow (/api/claims)', () => {
  let server;
  let baseUrl;
  let originalJwtSecret;
  let originalNodeEnv;

  let usersStore = [];
  let itemsStore = [];
  let claimsStore = [];

  let finderUser;
  let claimantOne;
  let claimantTwo;
  let strangerUser;

  let finderToken;
  let claimantOneToken;
  let claimantTwoToken;
  let strangerToken;

  let activeFoundItem;
  let activeLostItem;
  let recoveredFoundItem;

  function populateClaimFields(claimDoc, paths) {
    const item = itemsStore.find(
      (i) => String(i._id) === String(claimDoc.itemId?._id || claimDoc.itemId)
    );
    const claimant = usersStore.find(
      (u) => String(u._id) === String(claimDoc.claimantId?._id || claimDoc.claimantId)
    );

    const cloned = {
      _id: claimDoc._id,
      itemId: claimDoc.itemId,
      claimantId: claimDoc.claimantId,
      ownershipDescription: claimDoc.ownershipDescription,
      status: claimDoc.status,
      createdAt: claimDoc.createdAt,
      updatedAt: claimDoc.updatedAt,
    };

    const pathList = Array.isArray(paths)
      ? paths.map((p) => p.path)
      : [paths];

    if (pathList.includes('itemId') && item) {
      cloned.itemId = item;
    }
    if (pathList.includes('claimantId') && claimant) {
      cloned.claimantId = claimant;
    }
    return cloned;
  }

  function makeQuery(resolver) {
    const state = {
      populatePaths: [],
      sortSpec: null,
      skipCount: 0,
      limitCount: Infinity,
    };

    const queryObj = {
      session() {
        return queryObj;
      },
      select() {
        return queryObj;
      },
      populate(path) {
        if (Array.isArray(path)) {
          state.populatePaths.push(...path);
        } else {
          state.populatePaths.push({ path });
        }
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
        return Promise.resolve()
          .then(() => resolver(state))
          .then(onFulfilled, onRejected);
      },
    };

    return queryObj;
  }

  before(async () => {
    originalJwtSecret = process.env.JWT_SECRET;
    originalNodeEnv = process.env.NODE_ENV;
    process.env.JWT_SECRET = 'test-only-secret-for-claims-suite';
    process.env.NODE_ENV = 'test';

    finderUser = new User({
      name: 'Meera Krishnan',
      email: 'meera@campus.edu',
      password: 'hashedPassword1',
    });
    claimantOne = new User({
      name: 'Arjun Nair',
      email: 'arjun@campus.edu',
      password: 'hashedPassword2',
    });
    claimantTwo = new User({
      name: 'Sara Khan',
      email: 'sara@campus.edu',
      password: 'hashedPassword3',
    });
    strangerUser = new User({
      name: 'Vikram Joshi',
      email: 'vikram@campus.edu',
      password: 'hashedPassword4',
    });
    usersStore = [finderUser, claimantOne, claimantTwo, strangerUser];

    finderToken = generateToken(finderUser._id);
    claimantOneToken = generateToken(claimantOne._id);
    claimantTwoToken = generateToken(claimantTwo._id);
    strangerToken = generateToken(strangerUser._id);

    mock.method(db, 'isDatabaseConnected', () => true);

    mock.method(User, 'findById', async (id) => {
      return usersStore.find((u) => String(u._id) === String(id)) || null;
    });

    mock.method(mongoose, 'startSession', async () => {
      let activeTx = false;
      let snapshot = null;

      return {
        inTransaction() {
          return activeTx;
        },
        startTransaction() {
          activeTx = true;
          snapshot = {
            items: itemsStore.map((i) => ({ ...i })),
            claims: claimsStore.map((c) => ({ ...c })),
          };
        },
        async commitTransaction() {
          activeTx = false;
          snapshot = null;
        },
        async abortTransaction() {
          if (activeTx && snapshot) {
            itemsStore = snapshot.items;
            claimsStore = snapshot.claims;
          }
          activeTx = false;
          snapshot = null;
        },
        async endSession() {},
      };
    });

    mock.method(Item, 'findById', (id) =>
      makeQuery(() => {
        const targetId = id?._id ?? id;
        return itemsStore.find((i) => String(i._id) === String(targetId)) || null;
      })
    );

    mock.method(Item, 'find', (filter = {}) =>
      makeQuery(() => itemsStore.filter((doc) => matchesFilter(doc, filter)))
    );

    mock.method(Item, 'findOneAndUpdate', (filter, update) =>
      makeQuery(() => {
        const match = itemsStore.find((doc) => matchesFilter(doc, filter));
        if (!match) return null;
        if (update.$set) {
          Object.assign(match, update.$set);
        }
        match.updatedAt = new Date();
        return match;
      })
    );

    mock.method(Claim, 'findOne', (filter = {}) =>
      makeQuery(() => claimsStore.find((doc) => matchesFilter(doc, filter)) || null)
    );

    mock.method(Claim, 'findById', (id) =>
      makeQuery(() => {
        const targetId = id?._id ?? id;
        return claimsStore.find((doc) => String(doc._id) === String(targetId)) || null;
      })
    );

    mock.method(Claim, 'create', async (payload) => {
      const duplicate = claimsStore.find(
        (c) =>
          String(c.itemId) === String(payload.itemId) &&
          String(c.claimantId) === String(payload.claimantId)
      );
      if (duplicate) {
        const dupErr = new Error('Duplicate key');
        dupErr.code = 11000;
        dupErr.keyValue = { itemId: payload.itemId, claimantId: payload.claimantId };
        throw dupErr;
      }

      const now = new Date();
      const doc = new Claim({
        ...payload,
        createdAt: now,
        updatedAt: now,
      });
      await doc.validate();

      const stored = {
        _id: doc._id,
        itemId: doc.itemId,
        claimantId: doc.claimantId,
        ownershipDescription: doc.ownershipDescription,
        status: doc.status,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        async populate(paths) {
          const populated = populateClaimFields(this, paths);
          Object.assign(this, populated);
          return this;
        },
      };

      claimsStore.push(stored);
      return stored;
    });

    mock.method(Claim, 'find', (filter = {}) =>
      makeQuery((state) => {
        let results = claimsStore.filter((doc) => matchesFilter(doc, filter));
        if (state.sortSpec) {
          const [[field, dir]] = Object.entries(state.sortSpec);
          results = [...results].sort((a, b) => {
            const diff = new Date(a[field]).getTime() - new Date(b[field]).getTime();
            return dir === -1 ? -diff : diff;
          });
        }
        results = results.slice(state.skipCount, state.skipCount + state.limitCount);
        return results.map((doc) =>
          state.populatePaths.length > 0
            ? populateClaimFields(doc, state.populatePaths)
            : doc
        );
      })
    );

    mock.method(Claim, 'countDocuments', async (filter = {}) => {
      return claimsStore.filter((doc) => matchesFilter(doc, filter)).length;
    });

    mock.method(Claim, 'findOneAndUpdate', (filter, update) =>
      makeQuery(() => {
        const match = claimsStore.find((doc) => matchesFilter(doc, filter));
        if (!match) return null;
        if (update.$set) {
          Object.assign(match, update.$set);
        }
        match.updatedAt = new Date();
        return match;
      })
    );

    mock.method(Claim, 'updateMany', async (filter, update) => {
      let modifiedCount = 0;
      for (const doc of claimsStore) {
        if (matchesFilter(doc, filter)) {
          if (update.$set) {
            Object.assign(doc, update.$set);
          }
          doc.updatedAt = new Date();
          modifiedCount += 1;
        }
      }
      return { modifiedCount };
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
    claimsStore = [];

    activeFoundItem = {
      _id: new mongoose.Types.ObjectId(),
      title: 'Silver MacBook Pro Charger',
      description: 'Found on a study desk near window.',
      category: 'Electronics',
      color: 'Silver',
      location: 'Central Library',
      date: new Date('2026-12-09T10:00:00.000Z'),
      type: 'found',
      status: 'active',
      reportedBy: finderUser._id,
    };

    activeLostItem = {
      _id: new mongoose.Types.ObjectId(),
      title: 'Lost Student ID Card',
      description: 'Lost near engineering block steps.',
      category: 'ID Cards',
      color: 'White',
      location: 'Engineering Block',
      date: new Date('2026-12-09T10:00:00.000Z'),
      type: 'lost',
      status: 'active',
      reportedBy: finderUser._id,
    };

    recoveredFoundItem = {
      _id: new mongoose.Types.ObjectId(),
      title: 'Black Leather Wallet',
      description: 'Already returned to owner.',
      category: 'Wallets',
      color: 'Black',
      location: 'Main Cafeteria',
      date: new Date('2026-12-08T10:00:00.000Z'),
      type: 'found',
      status: 'recovered',
      reportedBy: finderUser._id,
    };

    itemsStore = [activeFoundItem, activeLostItem, recoveredFoundItem];
  });

  it('requires authentication on all claim endpoints', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();

    assert.equal((await fetch(`${baseUrl}/api/claims`, { method: 'POST' })).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/claims/my-claims`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/claims/received`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/claims/${fakeId}/status`, { method: 'PATCH' })).status,
      401
    );
  });

  it('submits a valid claim on an active found item and restricts private descriptions to authorized users', async () => {
    const res = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription:
          'Has my initials AN scratched near the MagSafe connector.',
      }),
    });

    const data = await res.json();
    assert.equal(res.status, 201);
    assert.equal(data.success, true);
    assert.equal(data.claim.status, 'pending');
    assert.equal(
      data.claim.ownershipDescription,
      'Has my initials AN scratched near the MagSafe connector.'
    );
    assert.equal(data.claim.claimant.email, undefined);

    // Claimant sees their own claim
    const myRes = await fetch(`${baseUrl}/api/claims/my-claims`, {
      headers: { Authorization: `Bearer ${claimantOneToken}` },
    });
    const myData = await myRes.json();
    assert.equal(myRes.status, 200);
    assert.equal(myData.claims.length, 1);

    // Finder sees received claim with ownershipDescription
    const recRes = await fetch(`${baseUrl}/api/claims/received`, {
      headers: { Authorization: `Bearer ${finderToken}` },
    });
    const recData = await recRes.json();
    assert.equal(recRes.status, 200);
    assert.equal(recData.claims.length, 1);
    assert.equal(
      recData.claims[0].ownershipDescription,
      'Has my initials AN scratched near the MagSafe connector.'
    );

    // Stranger cannot see anyone else's private ownership descriptions
    const strangerRecRes = await fetch(`${baseUrl}/api/claims/received`, {
      headers: { Authorization: `Bearer ${strangerToken}` },
    });
    const strangerRecData = await strangerRecRes.json();
    assert.equal(strangerRecRes.status, 200);
    assert.deepEqual(strangerRecData.claims, []);
  });

  it('allows claims on active lost items, and rejects duplicate claims, self-claims, and recovered-item claims', async () => {
    // Self-claim -> 403
    const selfRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${finderToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'I reported this item and am testing self claim.',
      }),
    });
    assert.equal(selfRes.status, 403);

    // Active lost-item claim by non-owner -> 201
    const lostRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: activeLostItem._id.toString(),
        ownershipDescription: 'Found this student ID card near the library desk.',
      }),
    });
    assert.equal(lostRes.status, 201);
    const lostClaimData = await lostRes.json();

    // Lost-item reporter sees the claim in /received and can approve it
    const lostRecRes = await fetch(`${baseUrl}/api/claims/received`, {
      headers: { Authorization: `Bearer ${finderToken}` },
    });
    const lostRecData = await lostRecRes.json();
    assert.equal(lostRecRes.status, 200);
    assert.equal(lostRecData.claims.length, 1);

    const approveLostClaimRes = await fetch(
      `${baseUrl}/api/claims/${lostClaimData.claim.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${finderToken}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      }
    );
    assert.equal(approveLostClaimRes.status, 200);
    assert.equal(activeLostItem.status, 'recovered');

    // Recovered-item claim -> 409
    const recoveredRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: recoveredFoundItem._id.toString(),
        ownershipDescription: 'Claiming an item that has already been recovered.',
      }),
    });
    assert.equal(recoveredRes.status, 409);

    // First valid claim succeeds -> 201
    const firstRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'Small blue tape wrapped around the cable base.',
      }),
    });
    assert.equal(firstRes.status, 201);

    // Duplicate claim by same user -> 409
    const dupRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'Submitting a second claim for the same item.',
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it('rejects unauthorized approval attempts with 403 Forbidden', async () => {
    const createRes = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'Serial ends in 94X and has tiny dent on corner.',
      }),
    });
    const { claim } = await createRes.json();

    // Claimant or stranger cannot approve
    const claimantApproveRes = await fetch(
      `${baseUrl}/api/claims/${claim.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${claimantOneToken}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      }
    );
    assert.equal(claimantApproveRes.status, 403);

    const strangerApproveRes = await fetch(
      `${baseUrl}/api/claims/${claim.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${strangerToken}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      }
    );
    assert.equal(strangerApproveRes.status, 403);
    assert.equal(activeFoundItem.status, 'active');
  });

  it('approving one claim marks item recovered, rejects competing claims, and blocks sequential re-approval', async () => {
    const res1 = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'Has a small green dot sticker on the adapter.',
      }),
    });
    const { claim: claim1 } = await res1.json();

    const res2 = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantTwoToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'I believe this is my charger left at the library.',
      }),
    });
    const { claim: claim2 } = await res2.json();

    // Finder approves claim1
    const approveRes = await fetch(
      `${baseUrl}/api/claims/${claim1.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${finderToken}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      }
    );
    const approveData = await approveRes.json();

    assert.equal(approveRes.status, 200);
    assert.equal(approveData.claim.status, 'approved');
    assert.equal(approveData.claim.claimant.email, 'arjun@campus.edu');
    assert.equal(approveData.rejectedOtherClaims, 1);
    assert.equal(activeFoundItem.status, 'recovered');

    // Competing claim2 is now rejected
    const claim2Record = claimsStore.find((c) => String(c._id) === claim2.id);
    assert.equal(claim2Record.status, 'rejected');

    // Trying to approve claim2 afterwards fails with 409 Conflict
    const secondApproveRes = await fetch(
      `${baseUrl}/api/claims/${claim2.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${finderToken}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      }
    );
    assert.equal(secondApproveRes.status, 409);

    // Trying to reject an already processed claim1 fails with 409 Conflict
    const reprocessRes = await fetch(
      `${baseUrl}/api/claims/${claim1.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${finderToken}`,
        },
        body: JSON.stringify({ status: 'rejected' }),
      }
    );
    assert.equal(reprocessRes.status, 409);
  });

  it('prevents multiple approvals when concurrent approval requests arrive for the same item', async () => {
    const res1 = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantOneToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'Concurrent claim 1 with unique scratch marks.',
      }),
    });
    const { claim: claim1 } = await res1.json();

    const res2 = await fetch(`${baseUrl}/api/claims`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${claimantTwoToken}`,
      },
      body: JSON.stringify({
        itemId: activeFoundItem._id.toString(),
        ownershipDescription: 'Concurrent claim 2 with serial number details.',
      }),
    });
    const { claim: claim2 } = await res2.json();

    const [respA, respB] = await Promise.all([
      fetch(`${baseUrl}/api/claims/${claim1.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${finderToken}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      }),
      fetch(`${baseUrl}/api/claims/${claim2.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${finderToken}`,
        },
        body: JSON.stringify({ status: 'approved' }),
      }),
    ]);

    const statuses = [respA.status, respB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [200, 409]);

    const approvedCount = claimsStore.filter((c) => c.status === 'approved').length;
    const rejectedCount = claimsStore.filter((c) => c.status === 'rejected').length;
    assert.equal(approvedCount, 1);
    assert.equal(rejectedCount, 1);
    assert.equal(activeFoundItem.status, 'recovered');
  });
});
