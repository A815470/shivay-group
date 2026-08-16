const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  property: {
    type: mongoose.Schema.ObjectId,
    ref: 'Property',
    required: [true, 'Booking must belong to a property']
  },
  name: {
    type: String,
    required: [true, 'Please provide your name']
  },
  email: {
    type: String,
    required: [true, 'Please provide your email']
  },
  phone: {
    type: String,
    required: [true, 'Please provide your phone number']
  },
  tokenAmount: {
    type: Number,
    required: [true, 'Booking must have a token amount']
  },
  // Platform's earnings on this deal — calculated at booking time from
  // the property's price and commissionPercentage. Stored as a
  // snapshot rather than recalculated later, since the property's
  // commissionPercentage or price could change after the fact and we
  // want the commission figure to reflect what applied at the time of
  // this specific booking.
  commissionAmount: {
    type: Number,
    default: 0
  },
  stripeSessionId: {
    type: String,
    // Unique guard against the same webhook event being processed
    // twice (Stripe retries on failure) — same pattern as the
    // idempotency fix from the Natours project.
    unique: true,
    sparse: true
  },
  paid: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

bookingSchema.pre(/^find/, function(next) {
  this.populate({ path: 'property', select: 'title slug imageCover' });
  next();
});

const Booking = mongoose.model('Booking', bookingSchema);

module.exports = Booking;
