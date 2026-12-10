const mongoose = require('mongoose');
const Claim = require('../models/Claim');
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { HTTP_STATUS } = require('../utils/constants');
const {
  isValidObjectId,
  parseStrictPositiveInt,
} = require('../utils/validators');

const PROCESSABLE_STATUSES = Object.freeze(['approved', 'rejected']);
const FILTERABLE_CLAIM_STATUSES = Object.freeze([
  'pending',
  'approved',
  'rejected',
]);

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;

/**
 * Formats a Claim document for authorized viewers (claimant or found item reporter).
 * Claimant email is only exposed once a claim has been approved to aid handoff.
 */
function formatClaimResponse(claim) {
  const item = claim.itemId;
  const claimant = claim.claimantId;

  const formattedItem =
    item && typeof item === 'object' && item.title
      ? {
          id: item._id,
          title: item.title,
          category: item.category,
          color: item.color,
          location: item.location,
          date: item.date,
          type: item.type,
          status: item.status,
        }
      : { id: item };

  let formattedClaimant = null;
  if (claimant && typeof claimant === 'object' && claimant.name) {
    formattedClaimant = {
      id: claimant._id,
      name: claimant.name,
      ...(claim.status === 'approved' &&
        claimant.email && { email: claimant.email }),
    };
  } else if (claimant) {
    formattedClaimant = { id: claimant };
  }

  return {
    id: claim._id,
    item: formattedItem,
    claimant: formattedClaimant,
    ownershipDescription: claim.ownershipDescription,
    status: claim.status,
    createdAt: claim.createdAt,
    updatedAt: claim.updatedAt,
  };
}

/**
 * Parses pagination and optional status filter query parameters for claim listings.
 */
function parseClaimListQuery(query = {}) {
  const filter = {};

  if (query.status) {
    const status = String(query.status).trim().toLowerCase();
    if (!FILTERABLE_CLAIM_STATUSES.includes(status)) {
      throw new AppError(
        'Invalid claim status filter. Allowed: pending, approved, rejected',
        HTTP_STATUS.BAD_REQUEST
      );
    }
    filter.status = status;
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
    page,
    limit,
    skip: (page - 1) * limit,
  };
}

/**
 * POST /api/claims
 * Submits a private ownership claim for an active found item.
 */
const submitClaim = asyncHandler(async (req, res) => {
  const { itemId, ownershipDescription } = req.body || {};

  if (!itemId || !isValidObjectId(itemId)) {
    throw new AppError(
      'Please provide a valid found item ID',
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const trimmedDescription =
    typeof ownershipDescription === 'string' ? ownershipDescription.trim() : '';

  if (trimmedDescription.length < 10 || trimmedDescription.length > 1000) {
    throw new AppError(
      'Ownership description must be between 10 and 1000 characters',
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const item = await Item.findById(itemId);
  if (!item) {
    throw new AppError('Item not found', HTTP_STATUS.NOT_FOUND);
  }

  if (item.type !== 'found') {
    throw new AppError(
      'Claims can only be submitted for found items',
      HTTP_STATUS.BAD_REQUEST
    );
  }

  if (item.status !== 'active') {
    throw new AppError(
      'This item has already been recovered and is no longer accepting claims',
      HTTP_STATUS.CONFLICT
    );
  }

  const reporterId = item.reportedBy?._id || item.reportedBy;
  if (String(reporterId) === String(req.user._id)) {
    throw new AppError(
      'You cannot submit a claim for your own found item',
      HTTP_STATUS.FORBIDDEN
    );
  }

  const existingClaim = await Claim.findOne({
    itemId: item._id,
    claimantId: req.user._id,
  });

  if (existingClaim) {
    throw new AppError(
      'You have already submitted a claim for this item',
      HTTP_STATUS.CONFLICT
    );
  }

  const claim = await Claim.create({
    itemId: item._id,
    claimantId: req.user._id,
    ownershipDescription: trimmedDescription,
    status: 'pending',
  });

  await claim.populate([
    { path: 'itemId', select: 'title category color location date type status' },
    { path: 'claimantId', select: 'name' },
  ]);

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: 'Ownership claim submitted successfully',
    claim: formatClaimResponse(claim),
  });
});

/**
 * GET /api/claims/my-claims
 * Lists ownership claims submitted by the authenticated user.
 */
const getMyClaims = asyncHandler(async (req, res) => {
  const { filter, page, limit, skip } = parseClaimListQuery(req.query);
  const queryFilter = { ...filter, claimantId: req.user._id };

  const [claims, total] = await Promise.all([
    Claim.find(queryFilter)
      .populate('itemId', 'title category color location date type status')
      .populate('claimantId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Claim.countDocuments(queryFilter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  res.status(HTTP_STATUS.OK).json({
    success: true,
    claims: claims.map(formatClaimResponse),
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
 * GET /api/claims/received
 * Lists ownership claims received on found items reported by the authenticated user.
 */
const getReceivedClaims = asyncHandler(async (req, res) => {
  const { filter, page, limit, skip } = parseClaimListQuery(req.query);

  const myFoundItems = await Item.find({
    reportedBy: req.user._id,
    type: 'found',
  }).select('_id');

  const itemIds = myFoundItems.map((item) => item._id);
  if (itemIds.length === 0) {
    return res.status(HTTP_STATUS.OK).json({
      success: true,
      claims: [],
      pagination: {
        total: 0,
        page,
        limit,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
  }

  const queryFilter = {
    ...filter,
    itemId: { $in: itemIds },
  };

  const [claims, total] = await Promise.all([
    Claim.find(queryFilter)
      .populate('itemId', 'title category color location date type status')
      .populate('claimantId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Claim.countDocuments(queryFilter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    claims: claims.map(formatClaimResponse),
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
 * PATCH /api/claims/:id/status
 * Approves or rejects a pending claim inside a MongoDB transaction.
 * Approving marks the item recovered and rejects competing pending claims atomically.
 */
const updateClaimStatus = asyncHandler(async (req, res) => {
  const nextStatus =
    typeof req.body?.status === 'string'
      ? req.body.status.trim().toLowerCase()
      : '';

  if (!PROCESSABLE_STATUSES.includes(nextStatus)) {
    throw new AppError(
      'Status must be either "approved" or "rejected"',
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const session = await mongoose.startSession();
  let updatedClaim = null;
  let rejectedOtherCount = 0;

  try {
    session.startTransaction();

    const claim = await Claim.findById(req.params.id).session(session);
    if (!claim) {
      throw new AppError('Claim not found', HTTP_STATUS.NOT_FOUND);
    }

    const item = await Item.findById(claim.itemId).session(session);
    if (!item) {
      throw new AppError('Associated item not found', HTTP_STATUS.NOT_FOUND);
    }

    const reporterId = item.reportedBy?._id || item.reportedBy;
    if (String(reporterId) !== String(req.user._id)) {
      throw new AppError(
        'Only the found item reporter can approve or reject claims',
        HTTP_STATUS.FORBIDDEN
      );
    }

    if (item.type !== 'found') {
      throw new AppError(
        'Claims can only be processed for found items',
        HTTP_STATUS.BAD_REQUEST
      );
    }

    if (item.status !== 'active') {
      throw new AppError(
        'This item has already been recovered',
        HTTP_STATUS.CONFLICT
      );
    }

    if (claim.status !== 'pending') {
      throw new AppError(
        'Only pending claims can be processed',
        HTTP_STATUS.CONFLICT
      );
    }

    if (nextStatus === 'rejected') {
      updatedClaim = await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'pending' },
        { $set: { status: 'rejected' } },
        { returnDocument: 'after', session }
      );

      if (!updatedClaim) {
        throw new AppError(
          'Only pending claims can be processed',
          HTTP_STATUS.CONFLICT
        );
      }
    } else {
      // Atomically claim the active -> recovered transition to prevent concurrent double approvals
      const recoveredItem = await Item.findOneAndUpdate(
        { _id: item._id, status: 'active' },
        { $set: { status: 'recovered' } },
        { returnDocument: 'after', session }
      );

      if (!recoveredItem) {
        throw new AppError(
          'This item has already been recovered by another approval',
          HTTP_STATUS.CONFLICT
        );
      }

      updatedClaim = await Claim.findOneAndUpdate(
        { _id: claim._id, status: 'pending' },
        { $set: { status: 'approved' } },
        { returnDocument: 'after', session }
      );

      if (!updatedClaim) {
        throw new AppError(
          'Only pending claims can be processed',
          HTTP_STATUS.CONFLICT
        );
      }

      const rejectResult = await Claim.updateMany(
        {
          itemId: item._id,
          _id: { $ne: claim._id },
          status: 'pending',
        },
        { $set: { status: 'rejected' } },
        { session }
      );

      rejectedOtherCount = rejectResult?.modifiedCount || 0;
    }

    await session.commitTransaction();
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    await session.endSession();
  }

  await updatedClaim.populate([
    { path: 'itemId', select: 'title category color location date type status' },
    { path: 'claimantId', select: 'name email' },
  ]);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message:
      nextStatus === 'approved'
        ? 'Claim approved and item marked as recovered'
        : 'Claim rejected successfully',
    claim: formatClaimResponse(updatedClaim),
    ...(nextStatus === 'approved' && { rejectedOtherClaims: rejectedOtherCount }),
  });
});

module.exports = {
  submitClaim,
  getMyClaims,
  getReceivedClaims,
  updateClaimStatus,
};
