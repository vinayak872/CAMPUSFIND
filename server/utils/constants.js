const ITEM_CATEGORIES = Object.freeze([
  'Electronics',
  'ID Cards',
  'Wallets',
  'Keys',
  'Books',
  'Accessories',
  'Others',
]);

const CAMPUS_LOCATIONS = Object.freeze([
  'Central Library',
  'Student Union',
  'Engineering Block',
  'Science Complex',
  'Main Cafeteria',
  'Sports Complex',
  'Auditorium',
  'Computer Center',
  'Hostel Area',
  'Parking Lot',
  'Campus Gate',
  'Other Campus Area',
]);

const ITEM_TYPES = Object.freeze(['lost', 'found']);

const ITEM_STATUSES = Object.freeze(['active', 'recovered']);

const CLAIM_STATUSES = Object.freeze(['pending', 'approved', 'rejected']);

const HTTP_STATUS = Object.freeze({
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
});

module.exports = {
  ITEM_CATEGORIES,
  CAMPUS_LOCATIONS,
  ITEM_TYPES,
  ITEM_STATUSES,
  CLAIM_STATUSES,
  HTTP_STATUS,
};
