const multer = require('multer');
const sharp = require('sharp');
const Property = require('../models/propertyModel');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const APIFeatures = require('../utils/apiFeatures');
const factory = require('./handlerFactory');

const multerStorage = multer.memoryStorage();

const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image')) {
    cb(null, true);
  } else {
    cb(new AppError('Not an image! Please upload only images.', 400), false);
  }
};

const upload = multer({
  storage: multerStorage,
  fileFilter: multerFilter
});

exports.uploadPropertyImages = upload.fields([
  { name: 'imageCover', maxCount: 1 },
  { name: 'images', maxCount: 6 }
]);

exports.resizePropertyImages = catchAsync(async (req, res, next) => {
  if (!req.files || (!req.files.imageCover && !req.files.images)) {
    return next();
  }

  if (req.files.imageCover) {
    req.body.imageCover = `property-${Date.now()}-cover.jpeg`;
    await sharp(req.files.imageCover[0].buffer)
      .resize(2000, 1333)
      .toFormat('jpeg')
      .jpeg({ quality: 90 })
      .toFile(`public/img/properties/${req.body.imageCover}`);
  }

  if (req.files.images) {
    req.body.images = [];
    await Promise.all(
      req.files.images.map(async (file, i) => {
        const filename = `property-${Date.now()}-${i + 1}.jpeg`;
        await sharp(file.buffer)
          .resize(2000, 1333)
          .toFormat('jpeg')
          .jpeg({ quality: 90 })
          .toFile(`public/img/properties/${filename}`);
        req.body.images.push(filename);
      })
    );
  }

  next();
});

// Public listing: buyers only ever see APPROVED properties, and never
// the owner field (already excluded by select: false on the model, so
// no extra .select() call is needed here — that's the point of putting
// the hiding rule on the schema rather than trusting every controller
// to remember to exclude it).
exports.getAllProperties = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(
    Property.find({ approvalStatus: 'approved' }),
    req.query
  )
    .filter()
    .keywordSearch()
    .sort()
    .limitFields()
    .paginate();

  const properties = await features.query;

  res.status(200).json({
    status: 'success',
    results: properties.length,
    data: { data: properties }
  });
});

// Public detail view — same approved-only + owner-hidden rule.
exports.getProperty = catchAsync(async (req, res, next) => {
  const property = await Property.findOne({
    _id: req.params.id,
    approvalStatus: 'approved'
  });

  if (!property) {
    return next(new AppError('No document found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { data: property }
  });
});

// Public seller submission: anyone can list a property to sell/rent,
// no login required. Owner contact details are required at this step,
// but the listing goes live as 'pending' — invisible to buyers — until
// an admin reviews and approves it.
exports.submitProperty = catchAsync(async (req, res, next) => {
  const { ownerName, ownerPhone, ownerEmail, ...propertyData } = req.body;

  if (!ownerName || !ownerPhone) {
    return next(
      new AppError(
        'Please provide the owner/seller name and phone number.',
        400
      )
    );
  }

  const property = await Property.create({
    ...propertyData,
    owner: { name: ownerName, phone: ownerPhone, email: ownerEmail },
    approvalStatus: 'pending',
    status: 'available'
  });

  res.status(201).json({
    status: 'success',
    message:
      'Your property has been submitted and is pending review. Our team will contact you once it is approved.',
    data: {
      data: {
        id: property._id,
        title: property.title,
        approvalStatus: property.approvalStatus
      }
    }
  });
});

// Admin-only: full visibility across every approval status, WITH owner
// contact details revealed (the only place in the codebase that
// explicitly requests the select: false fields back).
exports.getAllPropertiesForAdmin = catchAsync(async (req, res, next) => {
  const filter = {};
  if (req.query.approvalStatus) filter.approvalStatus = req.query.approvalStatus;

  const properties = await Property.find(filter)
    .select('+owner.name +owner.phone +owner.email')
    .sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: properties.length,
    data: { data: properties }
  });
});

// Admin-only: single property WITH owner details — this is the "admin
// looks up the seller's contact to connect a serious buyer" endpoint.
exports.getPropertyWithOwner = catchAsync(async (req, res, next) => {
  const property = await Property.findById(req.params.id).select(
    '+owner.name +owner.phone +owner.email'
  );

  if (!property) {
    return next(new AppError('No document found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { data: property }
  });
});

exports.approveProperty = catchAsync(async (req, res, next) => {
  const property = await Property.findByIdAndUpdate(
    req.params.id,
    { approvalStatus: 'approved' },
    { new: true, runValidators: true }
  );

  if (!property) {
    return next(new AppError('No document found with that ID', 404));
  }

  res.status(200).json({ status: 'success', data: { data: property } });
});

exports.rejectProperty = catchAsync(async (req, res, next) => {
  const property = await Property.findByIdAndUpdate(
    req.params.id,
    { approvalStatus: 'rejected' },
    { new: true, runValidators: true }
  );

  if (!property) {
    return next(new AppError('No document found with that ID', 404));
  }

  res.status(200).json({ status: 'success', data: { data: property } });
});

exports.createProperty = catchAsync(async (req, res, next) => {
  // Properties created directly by an admin/staff member (as opposed to
  // submitted publicly by a seller via /submit) don't need to sit in
  // the moderation queue — the person creating it IS the moderator.
  const property = await Property.create({
    ...req.body,
    approvalStatus: req.body.approvalStatus || 'approved'
  });

  res.status(201).json({
    status: 'success',
    data: { data: property }
  });
});
exports.updateProperty = factory.updateOne(Property);
exports.deleteProperty = factory.deleteOne(Property);

// GET /api/v1/properties/within/:distance/center/:latlng/unit/:unit
// Same geospatial pattern as the Natours tours-within feature — useful
// for a future "properties near me" search.
exports.getPropertiesWithin = catchAsync(async (req, res, next) => {
  const { distance, latlng, unit } = req.params;
  const [lat, lng] = latlng.split(',');

  const radius = unit === 'mi' ? distance / 3963.2 : distance / 6378.1;

  if (!lat || !lng) {
    return next(
      new AppError(
        'Please provide latitude and longitude in the format lat,lng.',
        400
      )
    );
  }

  const properties = await Property.find({
    approvalStatus: 'approved',
    location: { $geoWithin: { $centerSphere: [[lng, lat], radius] } }
  });

  res.status(200).json({
    status: 'success',
    results: properties.length,
    data: { data: properties }
  });
});
