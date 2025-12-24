const mongoose = require('mongoose');
const slugify = require('slugify');
const { AppError } = require('../middlewares/errorMiddleware');

const menuItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'A menu item must have a name'],
      trim: true,
      maxlength: [100, 'A menu item name must be less than 100 characters'],
      minlength: [3, 'A menu item name must be more than 3 characters'],
    },
    slug: String,
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot be more than 1000 characters'],
    },
    price: {
      type: Number,
      required: [true, 'A menu item must have a price'],
      min: [0, 'Price must be a positive number'],
    },
    compareAtPrice: {
      type: Number,
      validate: {
        validator: function (val) {
          // Only validate if compareAtPrice is set
          if (val == null) return true;
          return val > this.price;
        },
        message: 'Compare at price must be greater than the regular price',
      },
    },
    costPerItem: {
      type: Number,
      min: [0, 'Cost per item must be a positive number'],
    },
    category: {
      type: String,
      required: [true, 'Please provide a category'],
      enum: {
        values: [
          'appetizers',
          'main_course',
          'sides',
          'desserts',
          'beverages',
          'alcohol',
          'specials',
          'combos',
        ],
        message: 'Category is either: appetizers, main_course, sides, desserts, beverages, alcohol, specials, combos',
      },
    },
    subcategory: String,
    isVeg: {
      type: Boolean,
      default: false,
    },
    isVegan: {
      type: Boolean,
      default: false,
    },
    isGlutenFree: {
      type: Boolean,
      default: false,
    },
    isDairyFree: {
      type: Boolean,
      default: false,
    },
    isNutFree: {
      type: Boolean,
      default: false,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isSpicy: {
      type: Boolean,
      default: false,
    },
    spiceLevel: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    calories: Number,
    preparationTime: {
      // in minutes
      type: Number,
      min: [0, 'Preparation time must be a positive number'],
    },
    ingredients: [
      {
        name: String,
        isAllergen: Boolean,
      },
    ],
    nutritionalInfo: {
      servingSize: String,
      calories: Number,
      totalFat: Number,
      saturatedFat: Number,
      transFat: Number,
      cholesterol: Number,
      sodium: Number,
      totalCarbohydrates: Number,
      dietaryFiber: Number,
      sugars: Number,
      protein: Number,
      vitaminD: Number,
      calcium: Number,
      iron: Number,
      potassium: Number,
    },
    images: [
      {
        url: String,
        altText: String,
        isPrimary: {
          type: Boolean,
          default: false,
        },
      },
    ],
    addOns: [
      {
        name: String,
        description: String,
        price: Number,
        isAvailable: {
          type: Boolean,
          default: true,
        },
      },
    ],
    customizations: [
      {
        name: String,
        isRequired: Boolean,
        minSelections: {
          type: Number,
          default: 0,
        },
        maxSelections: Number,
        options: [
          {
            name: String,
            price: Number,
            isDefault: Boolean,
          },
        ],
      },
    ],
    restaurant: {
      type: mongoose.Schema.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Menu item must belong to a restaurant'],
    },
    createdBy: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Please provide the creator of this menu item'],
    },
    updatedBy: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for better query performance
menuItemSchema.index({ name: 'text', description: 'text' });
menuItemSchema.index({ restaurant: 1, category: 1 });
menuItemSchema.index({ isAvailable: 1, restaurant: 1 });

// Virtual populate for reviews
menuItemSchema.virtual('reviews', {
  ref: 'Review',
  foreignField: 'menuItem',
  localField: '_id',
});

// Document middleware: runs before .save() and .create()
menuItemSchema.pre('save', function (next) {
  // Create slug from name
  this.slug = slugify(this.name, { lower: true });
  next();
});

// Query middleware: populate createdBy and updatedBy
menuItemSchema.pre(/^find/, function (next) {
  this.populate({
    path: 'createdBy',
    select: 'name',
  }).populate({
    path: 'updatedBy',
    select: 'name',
  });
  next();
});

// Static method to get menu item stats by category for a restaurant
menuItemSchema.statics.getMenuStats = async function (restaurantId) {
  const stats = await this.aggregate([
    {
      $match: { restaurant: mongoose.Types.ObjectId(restaurantId) },
    },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        avgPrice: { $avg: '$price' },
        minPrice: { $min: '$price' },
        maxPrice: { $max: '$price' },
      },
    },
    {
      $sort: { _id: 1 },
    },
  ]);

  return stats;
};

// Call getMenuStats after save and remove
menuItemSchema.post('save', function () {
  this.constructor.getMenuStats(this.restaurant);
});

menuItemSchema.post('remove', function () {
  this.constructor.getMenuStats(this.restaurant);
});

// Add a method to check if the menu item is in stock
menuItemSchema.methods.isInStock = function (quantity = 1) {
  return this.isAvailable && (!this.inventory || this.inventory >= quantity);
};

// Add a method to get the final price after any discounts
menuItemSchema.methods.getFinalPrice = function () {
  return this.compareAtPrice && this.compareAtPrice > this.price
    ? this.compareAtPrice
    : this.price;
};

const MenuItem = mongoose.model('MenuItem', menuItemSchema);

module.exports = MenuItem;
