const mongoose = require('mongoose');
const slugify = require('slugify');
const { AppError } = require('../middlewares/errorMiddleware');

const restaurantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a name'],
      trim: true,
      maxlength: [100, 'Name cannot be more than 100 characters'],
    },
    slug: String,
    description: {
      type: String,
      required: [true, 'Please add a description'],
      maxlength: [1000, 'Description cannot be more than 1000 characters'],
    },
    address: {
      street: { type: String, required: [true, 'Please add a street address'] },
      city: { type: String, required: [true, 'Please add a city'] },
      state: { type: String, required: [true, 'Please add a state'] },
      zipCode: { type: String, required: [true, 'Please add a zip code'] },
      country: { type: String, required: [true, 'Please add a country'] },
      location: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          type: [Number],
          index: '2dsphere',
          required: [true, 'Please add coordinates'],
        },
        formattedAddress: String,
        street: String,
        city: String,
        state: String,
        zipCode: String,
        country: String,
      },
    },
    cuisineType: {
      type: [String],
      required: [true, 'Please add at least one cuisine type'],
      enum: [
        'Italian',
        'Chinese',
        'Indian',
        'Mexican',
        'Japanese',
        'American',
        'Mediterranean',
        'Thai',
        'Vietnamese',
        'Other',
      ],
    },
    averageRating: {
      type: Number,
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot be more than 5'],
    },
    priceRange: {
      type: String,
      enum: ['$', '$$', '$$$', '$$$$'],
      required: [true, 'Please add a price range'],
    },
    deliveryTime: {
      type: Number,
      required: [true, 'Please add estimated delivery time in minutes'],
    },
    minimumOrder: {
      type: Number,
      required: [true, 'Please add minimum order amount'],
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    openingHours: {
      monday: { open: String, close: String },
      tuesday: { open: String, close: String },
      wednesday: { open: String, close: String },
      thursday: { open: String, close: String },
      friday: { open: String, close: String },
      saturday: { open: String, close: String },
      sunday: { open: String, close: String },
    },
    menu: [
      {
        name: {
          type: String,
          required: [true, 'Please add a menu item name'],
        },
        description: String,
        price: {
          type: Number,
          required: [true, 'Please add a price'],
        },
        category: {
          type: String,
          required: [true, 'Please add a category'],
          enum: [
            'Appetizers',
            'Main Course',
            'Desserts',
            'Beverages',
            'Sides',
            'Specials',
          ],
        },
        isVeg: {
          type: Boolean,
          default: false,
        },
        isAvailable: {
          type: Boolean,
          default: true,
        },
        image: String,
      },
    ],
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Restaurant must belong to a user'],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Create restaurant slug from the name
restaurantSchema.pre('save', function (next) {
  this.slug = slugify(this.name, { lower: true });
  next();
});

// Cascade delete menu items when a restaurant is deleted
restaurantSchema.pre('remove', async function (next) {
  await this.model('Menu').deleteMany({ restaurant: this._id });
  next();
});

// Reverse populate with virtuals
restaurantSchema.virtual('reviews', {
  ref: 'Review',
  localField: '_id',
  foreignField: 'restaurant',
  justOne: false,
});

// Static method to get average rating
restaurantSchema.statics.getAverageRating = async function (restaurantId) {
  const obj = await this.aggregate([
    {
      $match: { restaurant: restaurantId },
    },
    {
      $group: {
        _id: '$restaurant',
        averageRating: { $avg: '$rating' },
      },
    },
  ]);

  try {
    await this.model('Restaurant').findByIdAndUpdate(restaurantId, {
      averageRating: obj[0] ? obj[0].averageRating : 0,
    });
  } catch (err) {
    console.error(err);
  }
};

// Call getAverageRating after save
restaurantSchema.post('save', function () {
  this.constructor.getAverageRating(this.restaurant);
});

// Call getAverageRating before remove
restaurantSchema.pre('remove', function () {
  this.constructor.getAverageRating(this.restaurant);
});

// Add geospatial indexing for location-based queries
restaurantSchema.index({ 'address.location': '2dsphere' });

module.exports = mongoose.model('Restaurant', restaurantSchema);
