const express = require('express');
const router = express.Router();
const {
  getDonations,
  getDonationById,
  createDonation,
} = require('../controllers/donationController');
const { writeLimiter } = require('../middleware/rateLimiter');

router.route('/')
  .get(getDonations)
  .post(writeLimiter, createDonation);

router.route('/:id')
  .get(getDonationById);

module.exports = router;
