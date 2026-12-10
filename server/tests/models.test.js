const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { User, Item, Claim } = require('../models');
const {
  ITEM_CATEGORIES,
  CAMPUS_LOCATIONS,
  ITEM_TYPES,
  ITEM_STATUSES,
  CLAIM_STATUSES,
} = require('../utils/constants');

async function getValidationError(doc) {
  try {
    await doc.validate();
    return null;
  } catch (err) {
    return err;
  }
}

test('User model validates required fields, email format, and password rules', async () => {
  const emptyError = await getValidationError(new User({}));
  assert.ok(emptyError?.errors.name, 'name should be required');
  assert.ok(emptyError?.errors.email, 'email should be required');
  assert.ok(emptyError?.errors.password, 'password should be required');

  const invalidError = await getValidationError(
    new User({
      name: 'A',
      email: 'not-an-email',
      password: '1234567',
    })
  );
  assert.ok(invalidError?.errors.name, 'short name should fail');
  assert.ok(invalidError?.errors.email, 'invalid email should fail');
  assert.ok(invalidError?.errors.password, 'short password should fail');

  const validUser = new User({
    name: 'Aarav Sharma',
    email: 'Aarav@Campus.edu',
    password: 'securePassword123',
  });
  await validUser.validate();
  assert.equal(validUser.email, 'aarav@campus.edu');
  assert.equal(User.schema.path('password').options.select, false);

  // Verify JSON serialization omits password and __v
  const serialized = validUser.toJSON();
  assert.equal(serialized.password, undefined);
  assert.equal(serialized.__v, undefined);

  // Verify bcrypt password comparison helper
  const hashed = await bcrypt.hash('securePassword123', 10);
  validUser.password = hashed;
  assert.equal(await validUser.comparePassword('securePassword123'), true);
  assert.equal(await validUser.comparePassword('wrongPassword'), false);
});

test('User model defines unique email index', () => {
  const emailPath = User.schema.path('email');
  assert.equal(emailPath.options.unique, true);
});

test('Item model validates required fields, enums, imageUrl, and indexes', async () => {
  const emptyError = await getValidationError(new Item({}));
  for (const field of [
    'title',
    'description',
    'category',
    'color',
    'location',
    'date',
    'type',
    'reportedBy',
  ]) {
    assert.ok(emptyError?.errors[field], `${field} should be required`);
  }

  const enumError = await getValidationError(
    new Item({
      title: 'Black Laptop Charger',
      description: '65W USB-C charger left near the charging station.',
      category: 'InvalidCategory',
      color: 'Black',
      location: 'Off-Campus Mall',
      date: new Date(),
      imageUrl: 'ftp://invalid-scheme.example/img.png',
      type: 'stolen',
      status: 'closed',
      reportedBy: new mongoose.Types.ObjectId(),
    })
  );
  assert.ok(enumError?.errors.category, 'invalid category should fail enum check');
  assert.ok(enumError?.errors.location, 'invalid location should fail enum check');
  assert.ok(enumError?.errors.type, 'invalid type should fail enum check');
  assert.ok(enumError?.errors.status, 'invalid status should fail enum check');
  assert.ok(enumError?.errors.imageUrl, 'non-http imageUrl should fail validation');

  const validItem = new Item({
    title: 'Blue Hydro Flask',
    description: '32oz insulated bottle with a silver cap and campus sticker.',
    category: ITEM_CATEGORIES[5],
    color: 'Blue',
    location: CAMPUS_LOCATIONS[2],
    date: new Date(),
    type: ITEM_TYPES[1],
    reportedBy: new mongoose.Types.ObjectId(),
  });
  await validItem.validate();
  assert.equal(validItem.status, ITEM_STATUSES[0]);
  assert.equal(validItem.imageUrl, '');

  const indexes = Item.schema.indexes().map(([fields]) => fields);
  assert.ok(
    indexes.some((idx) => idx.type === 1 && idx.status === 1 && idx.category === 1),
    'Item browse compound index should be defined'
  );
  assert.ok(
    indexes.some((idx) => idx.reportedBy === 1),
    'Item reportedBy index should be defined'
  );
  assert.ok(
    indexes.some((idx) => idx.title === 'text' && idx.description === 'text'),
    'Item text search index should be defined'
  );
});

test('Claim model validates required fields, status enum, and indexes', async () => {
  const emptyError = await getValidationError(new Claim({}));
  assert.ok(emptyError?.errors.itemId, 'itemId should be required');
  assert.ok(emptyError?.errors.claimantId, 'claimantId should be required');
  assert.ok(
    emptyError?.errors.ownershipDescription,
    'ownershipDescription should be required'
  );

  const invalidError = await getValidationError(
    new Claim({
      itemId: new mongoose.Types.ObjectId(),
      claimantId: new mongoose.Types.ObjectId(),
      ownershipDescription: 'Too short',
      status: 'accepted',
    })
  );
  assert.ok(
    invalidError?.errors.ownershipDescription,
    'short ownershipDescription should fail'
  );
  assert.ok(invalidError?.errors.status, 'invalid claim status should fail enum');

  const validClaim = new Claim({
    itemId: new mongoose.Types.ObjectId(),
    claimantId: new mongoose.Types.ObjectId(),
    ownershipDescription:
      'Has a scratched corner near the hinge and a math club sticker inside.',
  });
  await validClaim.validate();
  assert.equal(validClaim.status, CLAIM_STATUSES[0]);

  const indexes = Claim.schema.indexes();
  assert.ok(
    indexes.some(
      ([fields, options]) =>
        fields.itemId === 1 && fields.claimantId === 1 && options.unique === true
    ),
    'Claim unique { itemId, claimantId } index should be defined'
  );
});
