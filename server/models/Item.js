const mongoose = require('mongoose');
const {
  ITEM_CATEGORIES,
  CAMPUS_LOCATIONS,
  ITEM_TYPES,
  ITEM_STATUSES,
} = require('../utils/constants');
const { isValidOptionalHttpUrl } = require('../utils/validators');

const itemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Item title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters long'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Item description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters long'],
      maxlength: [1500, 'Description cannot exceed 1500 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      enum: {
        values: ITEM_CATEGORIES,
        message: `Category must be one of: ${ITEM_CATEGORIES.join(', ')}`,
      },
    },
    color: {
      type: String,
      required: [true, 'Color is required'],
      trim: true,
      minlength: [2, 'Color must be at least 2 characters long'],
      maxlength: [50, 'Color cannot exceed 50 characters'],
    },
    location: {
      type: String,
      required: [true, 'Campus location is required'],
      trim: true,
      enum: {
        values: CAMPUS_LOCATIONS,
        message: `Location must be one of: ${CAMPUS_LOCATIONS.join(', ')}`,
      },
    },
    date: {
      type: Date,
      required: [true, 'Date lost or found is required'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: isValidOptionalHttpUrl,
        message: 'Image URL must be a valid http:// or https:// URL',
      },
    },
    type: {
      type: String,
      required: [true, 'Item type (lost or found) is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: ITEM_TYPES,
        message: 'Type must be either "lost" or "found"',
      },
    },
    status: {
      type: String,
      lowercase: true,
      trim: true,
      default: 'active',
      enum: {
        values: ITEM_STATUSES,
        message: 'Status must be either "active" or "recovered"',
      },
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter user reference is required'],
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

// Query optimization indexes
itemSchema.index({ type: 1, status: 1, category: 1, createdAt: -1 });
itemSchema.index({ location: 1, status: 1, createdAt: -1 });
itemSchema.index({ type: 1, category: 1, date: -1 });
itemSchema.index({ reportedBy: 1, createdAt: -1 });
itemSchema.index({
  title: 'text',
  description: 'text',
  location: 'text',
  color: 'text',
});

const Item = mongoose.model('Item', itemSchema);

module.exports = Item;
