const express = require('express');
const router = express.Router();
const {
  getSosRequests,
  getSosRequestById,
  createSosRequest,
  updateSosStatus,
} = require('../controllers/sosController');
const { protect, authorize, optionalAuth } = require('../middleware/auth');
const { writeLimiter } = require('../middleware/rateLimiter');

router.route('/')
  .get(optionalAuth, getSosRequests)
  .post(writeLimiter, optionalAuth, createSosRequest);

router.route('/:id')
  .get(optionalAuth, getSosRequestById);

router.route('/:id/status')
  .put(protect, authorize('admin', 'responder'), updateSosStatus);

module.exports = router;
