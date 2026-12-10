const express = require('express');
const {
  submitClaim,
  getMyClaims,
  getReceivedClaims,
  updateClaimStatus,
} = require('../controllers/claimController');
const { protect } = require('../middleware/authMiddleware');
const requireDatabase = require('../middleware/dbCheckMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

// Every claim endpoint requires database connectivity and authentication
router.use(requireDatabase, protect);

router.post('/', submitClaim);
router.get('/my-claims', getMyClaims);
router.get('/received', getReceivedClaims);
router.patch('/:id/status', validateObjectId('id'), updateClaimStatus);

module.exports = router;
