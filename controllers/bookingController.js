const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Property = require('../models/propertyModel');
const Booking = require('../models/bookingModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const factory = require('./handlerFactory');

// A property can only be actively "booked" once — unlike Natours' tours
// (which have many dates and a per-date capacity), a property is a single
// physical unit. So the check here is simpler: is it still available at
// all, not "is this specific date full".
const assertPropertyIsBookable = async propertyId => {
  const property = await Property.findById(propertyId);

  if (!property) {
    throw new AppError('No property found with that ID.', 404);
  }

  if (property.approvalStatus !== 'approved') {
    throw new AppError('This property is not yet available for booking.', 400);
  }

  if (property.status !== 'available') {
    throw new AppError(
      'This property is no longer available for booking.',
      400
    );
  }

  return property;
};

exports.getCheckoutSession = catchAsync(async (req, res, next) => {
  const { propertyId } = req.params;
  const property = await assertPropertyIsBookable(propertyId);

  const { name, email, phone } = req.body;
  if (!name || !email || !phone) {
    return next(
      new AppError('Please provide your name, email, and phone number.', 400)
    );
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    success_url: `${req.protocol}://${req.get(
      'host'
    )}/payment-success?property=${property.slug}`,
    cancel_url: `${req.protocol}://${req.get('host')}/properties/${
      property.slug
    }`,
    customer_email: email,
    client_reference_id: propertyId,
    metadata: {
      name,
      phone,
      propertyId: propertyId.toString()
    },
    line_items: [
      {
        price_data: {
          currency: 'inr',
          product_data: {
            name: `Token booking amount — ${property.title}`,
            description: `Advance/token payment to express interest in ${property.title}`,
            images: [
              `${req.protocol}://${req.get('host')}/img/properties/${
                property.imageCover
              }`
            ]
          },
          unit_amount: property.tokenAmount * 100
        },
        quantity: 1
      }
    ],
    mode: 'payment'
  });

  res.status(200).json({
    status: 'success',
    session
  });
});

const createBookingFromSession = async session => {
  const propertyId = session.client_reference_id;
  const { name, phone } = session.metadata;
  const email = session.customer_email;
  const tokenAmount = session.amount_total / 100;

  const property = await Property.findById(propertyId);
  if (!property) {
    console.log('WEBHOOK: property not found for booking ❌');
    return;
  }

  const commissionAmount = Math.round(
    property.price * (property.commissionPercentage / 100)
  );

  await Booking.create({
    property: propertyId,
    name,
    email,
    phone,
    tokenAmount,
    commissionAmount,
    stripeSessionId: session.id,
    paid: true
  });

  // Mark the property as booked so no one else can pay the token amount
  // for the same property.
  await Property.findByIdAndUpdate(propertyId, { status: 'booked' });

  console.log('BOOKING CREATED SUCCESSFULLY IN DATABASE 🎉✅');
};

exports.webhookCheckout = catchAsync(async (req, res, next) => {
  const signature = req.headers['stripe-signature'];

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    // Idempotency guard: the unique index on Booking.stripeSessionId
    // means a Stripe retry of the same event will hit a duplicate-key
    // error on the second attempt rather than creating a second
    // booking — same pattern proven in the Natours project.
    try {
      await createBookingFromSession(event.data.object);
    } catch (err) {
      if (err.code === 11000) {
        console.log('WEBHOOK: booking already processed, skipping ✅');
        return res.status(200).json({ received: true });
      }
      console.log('WEBHOOK: error creating booking ❌', err.message);
      return res.status(500).send('Webhook processing error');
    }
  }

  res.status(200).json({ received: true });
});

exports.getAllBookings = factory.getAll(Booking);
exports.getBooking = factory.getOne(Booking);
exports.deleteBooking = factory.deleteOne(Booking);
