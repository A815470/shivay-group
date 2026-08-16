const express = require('express');
const bookingController = require('../controllers/bookingController');
const authController = require('../controllers/authController');

const router = express.Router();

// Public: anyone can start a token-payment checkout for an available
// property — no account required, matches the "book now, pay a token
// amount" flow described in the product brief.
router.post(
  '/checkout-session/:propertyId',
  bookingController.getCheckoutSession
);

router.use(authController.protect, authController.restrictTo('admin'));

router.route('/').get(bookingController.getAllBookings);
router
  .route('/:id')
  .get(bookingController.getBooking)
  .delete(bookingController.deleteBooking);

module.exports = router;
