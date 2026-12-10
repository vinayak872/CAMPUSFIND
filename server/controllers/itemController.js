const Item = require('../models/Item');
const Claim = require('../models/Claim');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const {
  ITEM_CATEGORIES,
  CAMPUS_LOCATIONS,
  ITEM_TYPES,
  ITEM_STATUSES,
  HTTP_STATUS,
} = require('../utils/constants');
const {
  escapeRegex,
  isValidOptionalHttpUrl,
  parseStrictPositiveInt,
  parseValidItemDate,
} = require('../utils/validators');
const { findMatchingItems } = require('../utils/matchingAlgorithm');

const ALLOWED_UPDATE_FIELDS = Object.freeze([
  'title',
  'description',
  'category',
  'color',
  'location',
  'date',
  'imageUrl',
  'type',
  'status',
]);

const SORT_OPTIONS = Object.freeze({
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  date_desc: { date: -1 },
  date_asc: { date: 1 },
});

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;

/**
 * Formats an Item document for public/API responses.
 * Explicitly excludes internal fields and private reporter details (such as email).
 */
function formatItemResponse(item) {
  const reporter = item.reportedBy;
  let formattedReporter = null;

  if (reporter && typeof reporter === 'object' && reporter.name) {
    formattedReporter = {
      id: reporter._id,
      name: reporter.name,
    };
  } else if (reporter) {
    formattedReporter = { id: reporter };
  }

  return {
    id: item._id,
    title: item.title,
    description: item.description,
    category: item.category,
    color: item.color,
    location: item.location,
    date: item.date,
    imageUrl: item.imageUrl || '',
    type: item.type,
    status: item.status,
    reportedBy: formattedReporter,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

/**
 * Validates item fields for creation or partial updates.
 * Returns normalized values for approved fields or throws a 400 AppError.
 */
function validateItemPayload(payload, { isUpdate = false } = {}) {
  const errors = [];
  const clean = {};

  if (!isUpdate || 'title' in payload) {
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';
    if (title.length < 3 || title.length > 120) {
      errors.push({
        field: 'title',
        message: 'Title must be between 3 and 120 characters',
      });
    } else {
      clean.title = title;
    }
  }

  if (!isUpdate || 'description' in payload) {
    const description =
      typeof payload.description === 'string' ? payload.description.trim() : '';
    if (description.length < 10 || description.length > 1500) {
      errors.push({
        field: 'description',
        message: 'Description must be between 10 and 1500 characters',
      });
    } else {
      clean.description = description;
    }
  }

  if (!isUpdate || 'category' in payload) {
    const category =
      typeof payload.category === 'string' ? payload.category.trim() : '';
    if (!ITEM_CATEGORIES.includes(category)) {
      errors.push({
        field: 'category',
        message: `Category must be one of: ${ITEM_CATEGORIES.join(', ')}`,
      });
    } else {
      clean.category = category;
    }
  }

  if (!isUpdate || 'color' in payload) {
    const color = typeof payload.color === 'string' ? payload.color.trim() : '';
    if (color.length < 2 || color.length > 50) {
      errors.push({
        field: 'color',
        message: 'Color must be between 2 and 50 characters',
      });
    } else {
      clean.color = color;
    }
  }

  if (!isUpdate || 'location' in payload) {
    const location =
      typeof payload.location === 'string' ? payload.location.trim() : '';
    if (!CAMPUS_LOCATIONS.includes(location)) {
      errors.push({
        field: 'location',
        message: `Location must be one of: ${CAMPUS_LOCATIONS.join(', ')}`,
      });
    } else {
      clean.location = location;
    }
  }

  if (!isUpdate || 'date' in payload) {
    const parsedDate = parseValidItemDate(payload.date);
    if (!parsedDate) {
      errors.push({
        field: 'date',
        message: 'Please provide a valid date that is not in the future',
      });
    } else {
      clean.date = parsedDate;
    }
  }

  if ('imageUrl' in payload) {
    if (payload.imageUrl === null || String(payload.imageUrl).trim() === '') {
      clean.imageUrl = '';
    } else if (
      typeof payload.imageUrl !== 'string' ||
      !isValidOptionalHttpUrl(payload.imageUrl)
    ) {
      errors.push({
        field: 'imageUrl',
        message: 'Image URL must be a valid http:// or https:// URL',
      });
    } else {
      clean.imageUrl = payload.imageUrl.trim();
    }
  }

  if (!isUpdate || 'type' in payload) {
    const type =
      typeof payload.type === 'string' ? payload.type.trim().toLowerCase() : '';
    if (!ITEM_TYPES.includes(type)) {
      errors.push({
        field: 'type',
        message: 'Type must be either "lost" or "found"',
      });
    } else {
      clean.type = type;
    }
  }

  if (isUpdate && 'status' in payload) {
    const status =
      typeof payload.status === 'string'
        ? payload.status.trim().toLowerCase()
        : '';
    if (!ITEM_STATUSES.includes(status)) {
      errors.push({
        field: 'status',
        message: 'Status must be either "active" or "recovered"',
      });
    } else {
      clean.status = status;
    }
  }

  if (errors.length > 0) {
    throw new AppError(
      errors.map((e) => e.message).join(', '),
      HTTP_STATUS.BAD_REQUEST,
      errors
    );
  }

  return clean;
}

/**
 * Parses and validates search, filter, sort, and pagination query parameters.
 */
function buildItemQueryOptions(query, baseFilter = {}) {
  const filter = { ...baseFilter };
  const searchTerm =
    typeof query.search === 'string'
      ? query.search.trim()
      : typeof query.q === 'string'
        ? query.q.trim()
        : '';

  if (searchTerm) {
    const regex = new RegExp(escapeRegex(searchTerm), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }

  if (query.category) {
    const category = String(query.category).trim();
    if (!ITEM_CATEGORIES.includes(category)) {
      throw new AppError(
        `Invalid category filter. Allowed: ${ITEM_CATEGORIES.join(', ')}`,
        HTTP_STATUS.BAD_REQUEST
      );
    }
    filter.category = category;
  }

  if (query.location) {
    const location = String(query.location).trim();
    if (!CAMPUS_LOCATIONS.includes(location)) {
      throw new AppError(
        `Invalid location filter. Allowed: ${CAMPUS_LOCATIONS.join(', ')}`,
        HTTP_STATUS.BAD_REQUEST
      );
    }
    filter.location = location;
  }

  if (query.type) {
    const type = String(query.type).trim().toLowerCase();
    if (!ITEM_TYPES.includes(type)) {
      throw new AppError(
        'Invalid type filter. Allowed: lost, found',
        HTTP_STATUS.BAD_REQUEST
      );
    }
    filter.type = type;
  }

  if (query.status) {
    const status = String(query.status).trim().toLowerCase();
    if (!ITEM_STATUSES.includes(status)) {
      throw new AppError(
        'Invalid status filter. Allowed: active, recovered',
        HTTP_STATUS.BAD_REQUEST
      );
    }
    filter.status = status;
  }

  const sortKey = query.sort ? String(query.sort).trim() : 'newest';
  const sortSpec = SORT_OPTIONS[sortKey];
  if (!sortSpec) {
    throw new AppError(
      `Invalid sort option. Allowed: ${Object.keys(SORT_OPTIONS).join(', ')}`,
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const page = parseStrictPositiveInt(query.page, DEFAULT_PAGE);
  const limit = parseStrictPositiveInt(query.limit, DEFAULT_LIMIT);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(
      'Page must be a positive integer',
      HTTP_STATUS.BAD_REQUEST
    );
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new AppError(
      `Limit must be an integer between 1 and ${MAX_LIMIT}`,
      HTTP_STATUS.BAD_REQUEST
    );
  }

  return {
    filter,
    sortSpec,
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

/**
 * Verifies the authenticated user is the owner of the item.
 */
function ensureItemOwnership(item, userId, actionLabel) {
  const ownerId = item.reportedBy?._id || item.reportedBy;
  if (String(ownerId) !== String(userId)) {
    throw new AppError(
      `You are not authorized to ${actionLabel} this item`,
      HTTP_STATUS.FORBIDDEN
    );
  }
}

/**
 * POST /api/items
 * Creates a new lost or found item report for the authenticated student.
 */
const createItem = asyncHandler(async (req, res) => {
  const validatedData = validateItemPayload(req.body || {}, {
    isUpdate: false,
  });

  // Always enforce owner and initial active status server-side
  const item = await Item.create({
    ...validatedData,
    status: 'active',
    reportedBy: req.user._id,
  });

  await item.populate('reportedBy', 'name');

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: 'Item reported successfully',
    item: formatItemResponse(item),
  });
});

/**
 * GET /api/items
 * Lists lost and found items with search, filters, sorting, and pagination.
 */
const getItems = asyncHandler(async (req, res) => {
  const { filter, sortSpec, page, limit, skip } = buildItemQueryOptions(
    req.query || {}
  );

  const [items, total] = await Promise.all([
    Item.find(filter)
      .populate('reportedBy', 'name')
      .sort(sortSpec)
      .skip(skip)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  res.status(HTTP_STATUS.OK).json({
    success: true,
    items: items.map(formatItemResponse),
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
    meta: {
      categories: ITEM_CATEGORIES,
      locations: CAMPUS_LOCATIONS,
    },
  });
});

/**
 * GET /api/items/my-items
 * Lists reports created by the currently authenticated student.
 */
const getMyItems = asyncHandler(async (req, res) => {
  const { filter, sortSpec, page, limit, skip } = buildItemQueryOptions(
    req.query || {},
    { reportedBy: req.user._id }
  );

  const [items, total] = await Promise.all([
    Item.find(filter)
      .populate('reportedBy', 'name')
      .sort(sortSpec)
      .skip(skip)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  res.status(HTTP_STATUS.OK).json({
    success: true,
    items: items.map(formatItemResponse),
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  });
});

/**
 * GET /api/items/:id
 * Returns public item details by ID without exposing private verification details.
 */
const getItemById = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).populate(
    'reportedBy',
    'name'
  );

  if (!item) {
    throw new AppError('Item not found', HTTP_STATUS.NOT_FOUND);
  }

  res.status(HTTP_STATUS.OK).json({
    success: true,
    item: formatItemResponse(item),
  });
});

/**
 * PATCH /api/items/:id
 * Updates approved fields on an item report if the requester is its owner.
 */
const updateItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) {
    throw new AppError('Item not found', HTTP_STATUS.NOT_FOUND);
  }

  ensureItemOwnership(item, req.user._id, 'update');

  // Whitelist approved fields to prevent mass-assignment (e.g., reportedBy, _id)
  const rawBody = req.body || {};
  const candidateUpdates = {};
  for (const field of ALLOWED_UPDATE_FIELDS) {
    if (Object.hasOwn(rawBody, field)) {
      candidateUpdates[field] = rawBody[field];
    }
  }

  if (Object.keys(candidateUpdates).length === 0) {
    throw new AppError(
      'Please provide at least one valid field to update',
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const validatedUpdates = validateItemPayload(candidateUpdates, {
    isUpdate: true,
  });

  Object.assign(item, validatedUpdates);
  await item.save();
  await item.populate('reportedBy', 'name');

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Item updated successfully',
    item: formatItemResponse(item),
  });
});

/**
 * DELETE /api/items/:id
 * Deletes an item report if the requester is its owner.
 */
const deleteItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) {
    throw new AppError('Item not found', HTTP_STATUS.NOT_FOUND);
  }

  ensureItemOwnership(item, req.user._id, 'delete');

  await Claim.deleteMany({ itemId: item._id });
  await item.deleteOne();

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Item deleted successfully',
  });
});

/**
 * GET /api/items/:id/matches
 * Returns up to 10 rule-based matches (matchingScore >= 60) from opposite-type active items.
 */
const getItemMatches = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) {
    throw new AppError('Item not found', HTTP_STATUS.NOT_FOUND);
  }

  const oppositeType = item.type === 'lost' ? 'found' : 'lost';
  const candidates = await Item.find({
    type: oppositeType,
    status: 'active',
  }).populate('reportedBy', 'name');

  const matches = findMatchingItems(item, candidates);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    itemId: item._id,
    scoreLabel:
      'Matching score (0-100) based on shared attributes, not a probability of ownership',
    totalMatches: matches.length,
    matches: matches.map((match) => ({
      item: formatItemResponse(match.item),
      matchingScore: match.matchingScore,
      maxScore: match.maxScore,
      reasons: match.reasons,
    })),
  });
});

module.exports = {
  createItem,
  getItems,
  getMyItems,
  getItemById,
  getItemMatches,
  updateItem,
  deleteItem,
};
