const Property = require('../models/propertyModel');
const ConstructionService = require('../models/constructionServiceModel');
const Booking = require('../models/bookingModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');

exports.getHome = catchAsync(async (req, res, next) => {
  const featuredProperties = await Property.find({
    featured: true,
    status: 'available',
    approvalStatus: 'approved'
  }).limit(6);

  // Fall back to most-recent listings if nothing is explicitly marked
  // featured yet, so the homepage is never empty on a fresh install.
  const properties = featuredProperties.length
    ? featuredProperties
    : await Property.find({ status: 'available', approvalStatus: 'approved' })
        .sort('-createdAt')
        .limit(6);

  const services = await ConstructionService.find().limit(6);

  res.status(200).render('home', {
    title: 'Shivay Group of Companies',
    properties,
    services
  });
});

exports.getProperties = catchAsync(async (req, res, next) => {
  const queryObj = { ...req.query };
  const filter = { approvalStatus: 'approved' };

  if (queryObj.category) filter.category = queryObj.category;
  if (queryObj.listingType) filter.listingType = queryObj.listingType;
  if (queryObj.city) filter['location.city'] = new RegExp(queryObj.city, 'i');

  let query = Property.find(filter);

  if (queryObj.keyword) {
    query = Property.find({
      ...filter,
      $or: [
        { title: { $regex: queryObj.keyword, $options: 'i' } },
        { 'location.address': { $regex: queryObj.keyword, $options: 'i' } }
      ]
    });
  }

  const properties = await query.sort('-createdAt');

  res.status(200).render('properties', {
    title: 'All Properties',
    properties,
    query: queryObj,
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY
  });
});

exports.getPropertyDetail = catchAsync(async (req, res, next) => {
  const property = await Property.findOne({
    slug: req.params.slug,
    approvalStatus: 'approved'
  });

  if (!property) {
    return next(new AppError('There is no property with that name.', 404));
  }

  res.status(200).render('propertyDetail', {
    title: property.title,
    property,
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
    stripePublicKey: process.env.STRIPE_PUBLIC_KEY
  });
});

exports.getConstruction = catchAsync(async (req, res, next) => {
  const services = await ConstructionService.find().sort('displayOrder');

  res.status(200).render('construction', {
    title: 'Construction Services',
    services
  });
});

exports.getAbout = (req, res) => {
  res.status(200).render('about', {
    title: 'About Us'
  });
};

exports.getContact = (req, res) => {
  res.status(200).render('contact', {
    title: 'Contact Us',
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY
  });
};

exports.getSellProperty = (req, res) => {
  res.status(200).render('sellProperty', {
    title: 'List Your Property'
  });
};

exports.getPaymentSuccess = catchAsync(async (req, res, next) => {
  res.status(200).render('paymentSuccess', {
    title: 'Booking Confirmed'
  });
});

exports.getPaymentCancel = (req, res) => {
  res.status(200).render('paymentCancel', {
    title: 'Payment Cancelled'
  });
};

exports.getLoginForm = (req, res) => {
  res.status(200).render('login', {
    title: 'Admin Login'
  });
};
