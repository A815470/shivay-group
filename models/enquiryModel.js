const mongoose = require('mongoose');
const validator = require('validator');

const enquirySchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['general', 'property', 'construction'],
    required: [true, 'An enquiry must have a type'],
    default: 'general'
  },
  name: {
    type: String,
    required: [true, 'Please provide your name'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Please provide your email'],
    validate: [validator.isEmail, 'Please provide a valid email']
  },
  phone: {
    type: String,
    required: [true, 'Please provide a phone number']
  },
  message: {
    type: String,
    required: [true, 'Please provide a message'],
    trim: true
  },
  // Only set when type === 'property' — links the enquiry to the
  // specific listing the user was looking at.
  property: {
    type: mongoose.Schema.ObjectId,
    ref: 'Property'
  },
  // Only set when type === 'construction' — which service they want a
  // quote for.
  service: {
    type: mongoose.Schema.ObjectId,
    ref: 'ConstructionService'
  },
  status: {
    type: String,
    enum: ['new', 'contacted', 'closed'],
    default: 'new'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

enquirySchema.pre(/^find/, function(next) {
  this.populate({ path: 'property', select: 'title slug' }).populate({
    path: 'service',
    select: 'name'
  });
  next();
});

const Enquiry = mongoose.model('Enquiry', enquirySchema);

module.exports = Enquiry;
