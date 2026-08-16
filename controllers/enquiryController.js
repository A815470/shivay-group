const Enquiry = require('../models/enquiryModel');
const catchAsync = require('../utils/catchAsync');
const factory = require('./handlerFactory');

// Allows nested routes like POST /api/v1/properties/:propertyId/enquiries
// to auto-fill the property field, same pattern as Natours' nested
// tour/review routes.
exports.setPropertyId = (req, res, next) => {
  if (req.params.propertyId && !req.body.property) {
    req.body.property = req.params.propertyId;
    req.body.type = 'general' in req.body ? req.body.type : 'property';
  }
  next();
};

exports.setServiceId = (req, res, next) => {
  if (req.params.serviceId && !req.body.service) {
    req.body.service = req.params.serviceId;
    req.body.type = 'construction';
  }
  next();
};

exports.createEnquiry = catchAsync(async (req, res, next) => {
  const enquiry = await Enquiry.create(req.body);

  res.status(201).json({
    status: 'success',
    data: { data: enquiry }
  });
});

exports.getAllEnquiries = factory.getAll(Enquiry);
exports.getEnquiry = factory.getOne(Enquiry);
exports.updateEnquiry = factory.updateOne(Enquiry);
exports.deleteEnquiry = factory.deleteOne(Enquiry);
