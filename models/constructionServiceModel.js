const mongoose = require('mongoose');
const slugify = require('slugify');

const constructionServiceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'A service must have a name'],
    trim: true,
    unique: true
  },
  slug: String,
  category: {
    type: String,
    enum: {
      values: ['construction', 'renovation', 'fitting', 'other'],
      message: 'Category must be construction, renovation, fitting, or other'
    },
    default: 'construction'
  },
  description: {
    type: String,
    required: [true, 'A service must have a description']
  },
  icon: {
    // Icon/image filename shown on the construction services page.
    type: String,
    default: 'default-service.jpg'
  },
  displayOrder: {
    // Lets the admin control the order services appear in, rather than
    // relying on insertion order or alphabetical sort.
    type: Number,
    default: 0
  },
  active: {
    type: Boolean,
    default: true
  }
});

constructionServiceSchema.pre('save', function(next) {
  this.slug = slugify(this.name, { lower: true, strict: true });
  next();
});

constructionServiceSchema.pre(/^find/, function(next) {
  this.find({ active: { $ne: false } });
  next();
});

const ConstructionService = mongoose.model(
  'ConstructionService',
  constructionServiceSchema
);

module.exports = ConstructionService;
