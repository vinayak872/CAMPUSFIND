const { describe, it, before, after, mock } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const {
  calculateMatchScore,
  findMatchingItems,
  areDatesWithinThreeDays,
  areTitlesSimilar,
} = require('../utils/matchingAlgorithm');
const { app } = require('../server');
const db = require('../config/db');
const Item = require('../models/Item');

const BASE_LOST_ITEM = {
  _id: 'item-lost-1',
  title: 'Black Casio Scientific Calculator',
  category: 'Electronics',
  location: 'Central Library',
  color: 'Black',
  date: '2026-12-08T10:00:00.000Z',
  type: 'lost',
  status: 'active',
};

describe('Rule-Based Matching Algorithm', () => {
  it('scores a perfect opposite-type match at 100 points with all 5 reasons', () => {
    const foundMatch = {
      _id: 'item-found-1',
      title: 'Casio Scientific Calculator',
      category: 'Electronics',
      location: 'Central Library',
      color: 'Black',
      date: '2026-12-09T14:00:00.000Z',
      type: 'found',
      status: 'active',
    };

    const result = calculateMatchScore(BASE_LOST_ITEM, foundMatch);
    assert.equal(result.matchingScore, 100);
    assert.equal(result.maxScore, 100);
    assert.equal(result.reasons.length, 5);

    const matches = findMatchingItems(BASE_LOST_ITEM, [foundMatch]);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].matchingScore, 100);
  });

  it('scores partial matches accurately and filters out scores below 60', () => {
    // Category (30) + Location (30) + Color (20) = 80 -> included
    const strongPartial = {
      _id: 'item-found-80',
      title: 'Apple MacBook Charger',
      category: 'Electronics',
      location: 'Central Library',
      color: 'Black',
      date: '2026-12-01T10:00:00.000Z',
      type: 'found',
      status: 'active',
    };

    // Category (30) + Color (20) = 50 -> excluded (< 60)
    const weakPartial = {
      _id: 'item-found-50',
      title: 'USB Flash Drive',
      category: 'Electronics',
      location: 'Sports Complex',
      color: 'Black',
      date: '2026-11-20T10:00:00.000Z',
      type: 'found',
      status: 'active',
    };

    const matches = findMatchingItems(BASE_LOST_ITEM, [
      weakPartial,
      strongPartial,
    ]);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].item._id, 'item-found-80');
    assert.equal(matches[0].matchingScore, 80);
    assert.equal(matches[0].reasons.length, 3);
  });

  it('scores completely different items at 0 points and returns no matches', () => {
    const unrelated = {
      _id: 'item-found-diff',
      title: 'Brown Leather Wallet',
      category: 'Wallets',
      location: 'Main Cafeteria',
      color: 'Brown',
      date: '2026-11-10T10:00:00.000Z',
      type: 'found',
      status: 'active',
    };

    const result = calculateMatchScore(BASE_LOST_ITEM, unrelated);
    assert.equal(result.matchingScore, 0);
    assert.deepEqual(result.reasons, []);
    assert.deepEqual(findMatchingItems(BASE_LOST_ITEM, [unrelated]), []);
  });

  it('does not award points for missing attributes on either item', () => {
    const blankA = {
      _id: 'blank-a',
      title: '',
      category: '',
      location: null,
      color: undefined,
      date: null,
      type: 'lost',
      status: 'active',
    };
    const blankB = {
      _id: 'blank-b',
      title: '   ',
      category: '',
      location: '',
      color: '',
      date: undefined,
      type: 'found',
      status: 'active',
    };

    const result = calculateMatchScore(blankA, blankB);
    assert.equal(result.matchingScore, 0);
    assert.deepEqual(result.reasons, []);
  });

  it('performs case-insensitive and whitespace-trimmed comparisons', () => {
    const messyFound = {
      _id: 'item-found-messy',
      title: '  casio scientific calculator ',
      category: '  ELECTRONICS ',
      location: ' central library  ',
      color: '  BLACK ',
      date: '2026-12-08T18:00:00.000Z',
      type: 'FOUND',
      status: 'ACTIVE',
    };

    const matches = findMatchingItems(BASE_LOST_ITEM, [messyFound]);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].matchingScore, 100);
    assert.equal(areTitlesSimilar('  CASIO CALCULATOR ', 'black casio calculator'), true);
  });

  it('respects the 3-day date boundary inclusively and rejects 4+ days', () => {
    const base = '2026-12-08T10:00:00.000Z';
    const exactlyThreeDaysLater = '2026-12-11T10:00:00.000Z';
    const exactlyThreeDaysEarlier = '2026-12-05T10:00:00.000Z';
    const justPastThreeDays = '2026-12-11T10:00:01.000Z';

    assert.equal(areDatesWithinThreeDays(base, exactlyThreeDaysLater), true);
    assert.equal(areDatesWithinThreeDays(base, exactlyThreeDaysEarlier), true);
    assert.equal(areDatesWithinThreeDays(base, justPastThreeDays), false);
    assert.equal(areDatesWithinThreeDays(base, 'invalid-date'), false);
  });

  it('excludes same-type items and the original item itself', () => {
    const sameIdOppositeType = {
      ...BASE_LOST_ITEM,
      type: 'found',
    };
    const sameTypeCandidate = {
      ...BASE_LOST_ITEM,
      _id: 'item-lost-2',
      type: 'lost',
    };

    const matches = findMatchingItems(BASE_LOST_ITEM, [
      sameIdOppositeType,
      sameTypeCandidate,
    ]);
    assert.deepEqual(matches, []);
  });

  it('excludes recovered items from match results', () => {
    const recoveredFound = {
      _id: 'item-found-recovered',
      title: 'Black Casio Scientific Calculator',
      category: 'Electronics',
      location: 'Central Library',
      color: 'Black',
      date: '2026-12-08T12:00:00.000Z',
      type: 'found',
      status: 'recovered',
    };

    const matches = findMatchingItems(BASE_LOST_ITEM, [recoveredFound]);
    assert.deepEqual(matches, []);
  });

  it('sorts matches by highest score and caps output at 10 matches', () => {
    const candidates = Array.from({ length: 14 }, (_, index) => ({
      _id: `found-${index}`,
      // Give the last items higher scores (title + date) to verify descending sort
      title: index >= 10 ? 'Casio Scientific Calculator' : 'Generic Electronics Gadget',
      category: 'Electronics',
      location: 'Central Library',
      color: index >= 5 ? 'Black' : 'Silver',
      date: index >= 10 ? '2026-12-08T12:00:00.000Z' : '2026-11-01T12:00:00.000Z',
      type: 'found',
      status: 'active',
    }));

    const matches = findMatchingItems(BASE_LOST_ITEM, candidates);
    assert.equal(matches.length, 10);
    assert.equal(matches[0].matchingScore, 100);
    for (let i = 1; i < matches.length; i += 1) {
      assert.ok(
        matches[i - 1].matchingScore >= matches[i].matchingScore,
        'Matches must be sorted descending by matchingScore'
      );
    }
  });

  it('awards no points when both items have empty category, location, or color', () => {
    const blankSource = {
      ...BASE_LOST_ITEM,
      _id: 'blank-src',
      category: '',
      location: '   ',
      color: '',
    };
    const blankCandidate = {
      ...BASE_LOST_ITEM,
      _id: 'blank-cand',
      type: 'found',
      category: '',
      location: '',
      color: '   ',
    };

    const result = calculateMatchScore(blankSource, blankCandidate);
    // Only title (+10) and date (+10) can score; empty must never equal empty.
    assert.equal(result.matchingScore, 20);
    assert.deepEqual(result.reasons, [
      'Similar title (+10)',
      'Event dates within 3 days (+10)',
    ]);
  });

  it('loses only the missing-field points when title, color, or date is absent', () => {
    const sparseFound = {
      ...BASE_LOST_ITEM,
      _id: 'found-sparse',
      type: 'found',
      title: '',
      color: undefined,
      date: null,
    };

    const result = calculateMatchScore(BASE_LOST_ITEM, sparseFound);
    assert.equal(result.matchingScore, 60); // category + location only
    assert.equal(findMatchingItems(BASE_LOST_ITEM, [sparseFound]).length, 1);
  });

  it('awards date points at exactly 3 days in either direction, never beyond', () => {
    const withDate = (date) => ({
      ...BASE_LOST_ITEM,
      _id: 'found-date',
      type: 'found',
      date,
    });
    const scoreFor = (date) =>
      calculateMatchScore(BASE_LOST_ITEM, withDate(date)).matchingScore;

    assert.equal(scoreFor('2026-12-11T10:00:00.000Z'), 100); // exactly +3 days
    assert.equal(scoreFor('2026-12-05T10:00:00.000Z'), 100); // exactly -3 days
    assert.equal(scoreFor('2026-12-11T10:00:01.000Z'), 90); // 3 days + 1 second
    assert.equal(scoreFor('2026-12-04T09:59:59.000Z'), 90); // 3 days + 1 second earlier
  });

  it('earns no date points for invalid, empty, or missing date values', () => {
    const withDate = (date) => ({
      ...BASE_LOST_ITEM,
      _id: 'found-bad-date',
      type: 'found',
      date,
    });

    for (const badDate of ['not-a-date', '', null, undefined]) {
      const result = calculateMatchScore(BASE_LOST_ITEM, withDate(badDate));
      assert.equal(result.matchingScore, 90, `date=${String(badDate)} must lose date points`);
      assert.ok(
        !result.reasons.some((reason) => reason.includes('3 days')),
        'no date reason may appear for an invalid date'
      );
    }
  });

  it('excludes recovered candidates regardless of status casing', () => {
    const perfectButRecovered = (status) => ({
      ...BASE_LOST_ITEM,
      _id: 'found-recovered-case',
      type: 'found',
      status,
    });

    assert.deepEqual(findMatchingItems(BASE_LOST_ITEM, [perfectButRecovered('Recovered')]), []);
    assert.deepEqual(findMatchingItems(BASE_LOST_ITEM, [perfectButRecovered('RECOVERED')]), []);
    assert.equal(findMatchingItems(BASE_LOST_ITEM, [perfectButRecovered('Active')]).length, 1);
  });

  it('keeps a recovered source item matchable (documented current behaviour)', () => {
    // NOTE: findMatchingItems checks candidate status only. A recovered SOURCE
    // still returns matches. Pinning this deliberately: if product intent is
    // "recovered items get no suggestions", flip this test and add a guard.
    const recoveredSource = { ...BASE_LOST_ITEM, status: 'recovered' };
    const perfectFound = { ...BASE_LOST_ITEM, _id: 'found-for-recovered-src', type: 'found' };

    assert.equal(findMatchingItems(recoveredSource, [perfectFound]).length, 1);
  });

  it('gives no title points when titles contain only stop words', () => {
    assert.equal(areTitlesSimilar('Lost Item', 'Found Item'), false);
    assert.equal(areTitlesSimilar('My lost item', 'The found item'), false);

    const result = calculateMatchScore(
      { ...BASE_LOST_ITEM, title: 'Lost Item' },
      { ...BASE_LOST_ITEM, _id: 'found-stopwords', type: 'found', title: 'Found Item' },
    );
    assert.equal(result.matchingScore, 90); // everything except title
  });

  it('applies the half-of-shorter-title rule at its exact boundaries', () => {
    assert.equal(areTitlesSimilar('Casio Calculator', 'Casio Watch'), true); // 1 of 2 = 50%
    assert.equal(areTitlesSimilar('Casio Scientific Calculator', 'Casio Watch Brand'), false); // 1 of 3 < 50%
    assert.equal(areTitlesSimilar('Wallet', 'Brown Leather Wallet'), true); // shorter side fully contained
    assert.equal(areTitlesSimilar('Calculator Scientific Casio Black', 'Black Casio Scientific Calculator'), true); // word order ignored
  });

  it('keeps input order for equal scores (stable sort, no hidden tie-break)', () => {
    const tied = ['tie-a', 'tie-b', 'tie-c', 'tie-d'].map((_id) => ({
      ...BASE_LOST_ITEM,
      _id,
      type: 'found',
    }));

    const matches = findMatchingItems(BASE_LOST_ITEM, tied);
    assert.deepEqual(
      matches.map((match) => match.item._id),
      ['tie-a', 'tie-b', 'tie-c', 'tie-d'],
    );
  });

  it('honours custom minScore and maxResults options', () => {
    const perfect = { ...BASE_LOST_ITEM, _id: 'opt-perfect', type: 'found' };
    const sixty = {
      ...BASE_LOST_ITEM,
      _id: 'opt-sixty',
      type: 'found',
      title: 'USB Flash Drive',
      color: 'Silver',
      date: '2026-11-01T10:00:00.000Z',
    };
    const candidates = [sixty, perfect];

    assert.equal(findMatchingItems(BASE_LOST_ITEM, candidates).length, 2);
    assert.deepEqual(
      findMatchingItems(BASE_LOST_ITEM, candidates, { minScore: 61 }).map((m) => m.item._id),
      ['opt-perfect'],
    );
    assert.equal(findMatchingItems(BASE_LOST_ITEM, candidates, { maxResults: 1 }).length, 1);
  });

  it('requires both whitespace-padded and mixed-case types to be recognised', () => {
    const messySource = { ...BASE_LOST_ITEM, _id: 'src-messy', type: '  Lost ' };
    const messyCandidate = {
      ...BASE_LOST_ITEM,
      _id: 'cand-messy',
      type: 'FOUND',
      status: '  Active ',
    };

    assert.equal(findMatchingItems(messySource, [messyCandidate]).length, 1);
    assert.deepEqual(findMatchingItems({ ...BASE_LOST_ITEM, type: 'stolen' }, [messyCandidate]), []);
  });

  it('never exceeds 100 and never scores non-string attributes', () => {
    const weirdCandidate = {
      _id: 'weird',
      title: 42,
      category: 42,
      location: { name: 'Central Library' },
      color: ['Black'],
      date: '2026-12-08T10:00:00.000Z',
      type: 'found',
      status: 'active',
    };
    const weirdSource = { ...weirdCandidate, _id: 'weird-src', type: 'lost' };

    const result = calculateMatchScore(weirdSource, weirdCandidate);
    assert.equal(result.matchingScore, 10); // date only; 42!==42, no coercion anywhere
    assert.ok(result.matchingScore <= result.maxScore);
    assert.equal(result.maxScore, 100);
  });

  it('scores a null or undefined source as zero without crashing', () => {
    const perfectFound = { ...BASE_LOST_ITEM, _id: 'found-vs-null', type: 'found' };

    assert.equal(calculateMatchScore(null, perfectFound).matchingScore, 0);
    assert.equal(calculateMatchScore(undefined, perfectFound).matchingScore, 0);
    assert.deepEqual(findMatchingItems(null, [perfectFound]), []);
    assert.deepEqual(findMatchingItems(undefined, [perfectFound]), []);
  });

  it('skips null, undefined, and primitive entries inside the candidate list', () => {
    const perfectFound = { ...BASE_LOST_ITEM, _id: 'found-among-junk', type: 'found' };

    const matches = findMatchingItems(BASE_LOST_ITEM, [
      null,
      undefined,
      42,
      'found',
      {},
      perfectFound,
    ]);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].item._id, 'found-among-junk');
  });

  it('fails soft instead of throwing on invalid candidate lists and options', () => {
    const perfectFound = { ...BASE_LOST_ITEM, _id: 'found-failsoft', type: 'found' };

    for (const badList of [null, 42, {}, 'abc']) {
      assert.deepEqual(findMatchingItems(BASE_LOST_ITEM, badList), []);
    }

    assert.equal(findMatchingItems(BASE_LOST_ITEM, [perfectFound], null).length, 1);
    assert.equal(findMatchingItems(BASE_LOST_ITEM, [perfectFound], 'options').length, 1);
    assert.equal(findMatchingItems(BASE_LOST_ITEM, [perfectFound], { minScore: NaN }).length, 1);
    assert.equal(findMatchingItems(BASE_LOST_ITEM, [perfectFound], { maxResults: NaN }).length, 1);
    assert.deepEqual(findMatchingItems(BASE_LOST_ITEM, [perfectFound], { maxResults: -3 }), []);
    assert.equal(
      findMatchingItems(BASE_LOST_ITEM, [perfectFound, perfectFound], { maxResults: 2.5 }).length,
      2,
    );
  });

  it('pins the public score-for-same-type behaviour of calculateMatchScore', () => {
    // calculateMatchScore is a pure similarity scorer and does not filter by
    // type; findMatchingItems is the gatekeeper that enforces opposite types.
    const identicalLost = { ...BASE_LOST_ITEM, _id: 'lost-clone' };

    assert.equal(calculateMatchScore(BASE_LOST_ITEM, identicalLost).matchingScore, 100);
    assert.deepEqual(findMatchingItems(BASE_LOST_ITEM, [identicalLost]), []);
  });
});

describe('GET /api/items/:id/matches endpoint', () => {
  let server;
  let baseUrl;
  let store = [];

  before(async () => {
    const lostId = new mongoose.Types.ObjectId();
    const foundBestId = new mongoose.Types.ObjectId();
    const foundMidId = new mongoose.Types.ObjectId();
    const foundRecoveredId = new mongoose.Types.ObjectId();
    const reporterId = new mongoose.Types.ObjectId();

    store = [
      {
        _id: lostId,
        title: 'Blue Hydro Flask Bottle',
        description: 'Insulated water bottle left on second floor table.',
        category: 'Accessories',
        color: 'Blue',
        location: 'Central Library',
        date: new Date('2026-12-08T10:00:00.000Z'),
        imageUrl: '',
        type: 'lost',
        status: 'active',
        reportedBy: { _id: reporterId, name: 'Asha Verma', email: 'asha@campus.edu' },
      },
      {
        _id: foundBestId,
        title: 'Hydro Flask Water Bottle',
        description: 'Found near study desks.',
        category: 'Accessories',
        color: 'Blue',
        location: 'Central Library',
        date: new Date('2026-12-09T11:00:00.000Z'),
        imageUrl: '',
        type: 'found',
        status: 'active',
        reportedBy: { _id: reporterId, name: 'Karan Mehta', email: 'karan@campus.edu' },
      },
      {
        _id: foundMidId,
        title: 'Stainless Steel Keychain',
        description: 'Found near library entrance.',
        category: 'Accessories',
        color: 'Blue',
        location: 'Central Library',
        date: new Date('2026-11-15T10:00:00.000Z'),
        imageUrl: '',
        type: 'found',
        status: 'active',
        reportedBy: { _id: reporterId, name: 'Neha Das', email: 'neha@campus.edu' },
      },
      {
        _id: foundRecoveredId,
        title: 'Blue Hydro Flask Bottle',
        description: 'Already returned to owner.',
        category: 'Accessories',
        color: 'Blue',
        location: 'Central Library',
        date: new Date('2026-12-08T12:00:00.000Z'),
        imageUrl: '',
        type: 'found',
        status: 'recovered',
        reportedBy: { _id: reporterId, name: 'Neha Das', email: 'neha@campus.edu' },
      },
    ];

    mock.method(db, 'isDatabaseConnected', () => true);

    mock.method(Item, 'findById', async (id) => {
      return store.find((item) => String(item._id) === String(id)) || null;
    });

    mock.method(Item, 'find', (filter = {}) => ({
      populate() {
        return Promise.resolve(
          store.filter((item) => {
            if (filter.type && item.type !== filter.type) return false;
            if (filter.status && item.status !== filter.status) return false;
            return true;
          })
        );
      },
    }));

    server = await new Promise((resolve) => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    mock.restoreAll();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('returns ranked matchingScore results for a valid item and excludes recovered items and private emails', async () => {
    const targetId = store[0]._id.toString();
    const res = await fetch(`${baseUrl}/api/items/${targetId}/matches`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.success, true);
    assert.match(data.scoreLabel, /matching score/i);
    assert.doesNotMatch(data.scoreLabel, /^probability/i);
    assert.equal(data.totalMatches, 2);

    assert.equal(data.matches[0].matchingScore, 100);
    assert.equal(data.matches[1].matchingScore, 80);
    assert.equal(data.matches[0].item.reportedBy.name, 'Karan Mehta');
    assert.equal(data.matches[0].item.reportedBy.email, undefined);
  });

  it('returns 400 for invalid item ID and 404 for unknown item ID', async () => {
    const invalidRes = await fetch(`${baseUrl}/api/items/invalid-id/matches`);
    assert.equal(invalidRes.status, 400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const missingRes = await fetch(`${baseUrl}/api/items/${missingId}/matches`);
    assert.equal(missingRes.status, 404);
  });
});
