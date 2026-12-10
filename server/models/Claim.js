const mongoose = require('mongoose');
const { CLAIM_STATUSES } = require('../utils/constants');

const claimSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Item reference is required'],
    },
    claimantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Claimant user reference is required'],
    },
    ownershipDescription: {
      type: String,
      required: [true, 'Ownership description is required'],
      trim: true,
      minlength: [
        10,
        'Ownership description must be at least 10 characters long',
      ],
      maxlength: [1000, 'Ownership description cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      lowercase: true,
      trim: true,
      default: 'pending',
      enum: {
        values: CLAIM_STATUSES,
        message: 'Claim status must be pending, approved, or rejected',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Prevent the same user from submitting multiple claims for the same item
claimSchema.index({ itemId: 1, claimantId: 1 }, { unique: true });
claimSchema.index({ itemId: 1, status: 1, createdAt: -1 });
claimSchema.index({ claimantId: 1, createdAt: -1 });

const Claim = mongoose.model('Claim', claimSchema);

module.exports = Claim;
