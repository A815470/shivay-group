const mongoose = require('mongoose');
const slugify = require('slugify');

const propertySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'A property must have a title'],
      trim: true,
      maxlength: [
        120,
        'A property title must have less or equal than 120 characters'
      ]
    },
    slug: String,
    category: {
      type: String,
      required: [true, 'A property must have a category'],
      enum: {
        values: ['plot', 'house', 'shop', 'farmhouse', 'commercial'],
        message:
          'Category must be one of: plot, house, shop, farmhouse, commercial'
      }
    },
    listingType: {
      type: String,
      required: [true, 'A property must be for rent or sale'],
      enum: {
        values: ['rent', 'sale'],
        message: 'Listing type must be either rent or sale'
      }
    },
    price: {
      type: Number,
      required: [true, 'A property must have a price']
    },
    // For rent listings, price is usually "per month" — kept explicit
    // rather than assumed, since sale listings don't have a period.
    priceUnit: {
      type: String,
      enum: ['total', 'per-month'],
      default: 'total'
    },
    area: {
      type: Number,
      required: [true, 'A property must have an area']
    },
    areaUnit: {
      type: String,
      enum: ['sqft', 'sqyd', 'acre'],
      default: 'sqft'
    },
    description: {
      type: String,
      trim: true,
      required: [true, 'A property must have a description']
    },
    // GeoJSON point — same pattern as Natours' startLocation, enables
    // MongoDB's geospatial queries (find properties near a point) and
    // gives the exact coordinates needed to place a Google Maps marker.
    location: {
      type: {
        type: String,
        default: 'Point',
        enum: ['Point']
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: [true, 'A property must have location coordinates']
      },
      address: {
        type: String,
        required: [true, 'A property must have an address']
      },
      city: String,
      state: String
    },
    imageCover: {
      type: String,
      required: [true, 'A property must have a cover image']
    },
    images: [String],
    status: {
      type: String,
      enum: ['available', 'booked', 'sold', 'rented'],
      default: 'available'
    },
    // Marketplace moderation: a seller-submitted property starts as
    // 'pending' and never shows up in public listings until an admin
    // approves it — same safety principle as most listing marketplaces,
    // and it stops unverified submissions going live automatically.
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },
    // Owner/seller contact — deliberately hidden from every normal query
    // via select: false, the exact same pattern used for User.password
    // elsewhere in this codebase. A buyer browsing the site, and even a
    // populated reference from another document, will NEVER receive
    // these fields unless a query explicitly does
    // .select('+owner.name +owner.phone +owner.email'), which only the
    // admin-only "manage" routes do. This is the actual mechanism that
    // keeps buyer and seller from ever seeing each other's details —
    // the platform is the only party that can see both sides.
    owner: {
      name: {
        type: String,
        required: [true, 'Seller name is required'],
        select: false
      },
      phone: {
        type: String,
        required: [true, "Seller's phone number is required"],
        select: false
      },
      email: {
        type: String,
        select: false
      }
    },
    // Platform's cut on a completed deal, as a percentage of the
    // property price. Set by admin at approval time (or defaults),
    // used to calculate Booking.commissionAmount.
    commissionPercentage: {
      type: Number,
      default: 2,
      min: 0,
      max: 100
    },
    featured: {
      type: Boolean,
      default: false
    },
    tokenAmount: {
      type: Number,
      default: 5000,
      // The advance/booking-token amount a user pays via Stripe to
      // express serious interest — distinct from the full property price.
      required: [true, 'A property must have a token booking amount']
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

propertySchema.index({ location: '2dsphere' });
propertySchema.index({ slug: 1 });
propertySchema.index({ category: 1, listingType: 1 });
propertySchema.index({ price: 1 });

propertySchema.pre('save', function(next) {
  this.slug = slugify(this.title, { lower: true, strict: true });
  next();
});

const Property = mongoose.model('Property', propertySchema);

module.exports = Property;
