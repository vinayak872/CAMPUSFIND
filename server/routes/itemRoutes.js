const express = require('express');
const {
  createItem,
  getItems,
  getMyItems,
  getItemById,
  getItemMatches,
  updateItem,
  deleteItem,
} = require('../controllers/itemController');
const { protect } = require('../middleware/authMiddleware');
const requireDatabase = require('../middleware/dbCheckMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

// Public browse & authenticated "my-items" (defined before /:id to avoid route collision)
router.get('/', requireDatabase, getItems);
router.get('/my-items', requireDatabase, protect, getMyItems);
router.post('/', requireDatabase, protect, createItem);

router.get('/:id/matches', requireDatabase, validateObjectId('id'), getItemMatches);
router.get('/:id', requireDatabase, validateObjectId('id'), getItemById);
router.patch(
  '/:id',
  requireDatabase,
  protect,
  validateObjectId('id'),
  updateItem
);
router.delete(
  '/:id',
  requireDatabase,
  protect,
  validateObjectId('id'),
  deleteItem
);

module.exports = router;
