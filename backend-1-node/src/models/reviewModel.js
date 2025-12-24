const mongoose = require('mongoose');
const { AppError } = require('../middlewares/errorMiddleware');

const reviewSchema = new mongoose.Schema(
  {
    review: {
      type: String,
      required: [true, 'Review cannot be empty'],
      trim: true,
      maxlength: [1000, 'Review cannot be more than 1000 characters'],
    },
    rating: {
      type: Number,
      required: [true, 'Please provide a rating'],
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating must be at most 5'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    restaurant: {
      type: mongoose.Schema.ObjectId,
      ref: 'Restaurant',
      required: [true, 'Review must belong to a restaurant'],
    },
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Review must belong to a user'],
    },
    order: {
      type: mongoose.Schema.ObjectId,
      ref: 'Order',
      required: [true, 'Review must be associated with an order'],
    },
    reply: {
      text: String,
      repliedBy: {
        type: mongoose.Schema.ObjectId,
        ref: 'User',
      },
      repliedAt: Date,
    },
    isActive: {
      type: Boolean,
      default: true,
      select: false,
    },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Prevent duplicate reviews from the same user for the same restaurant
reviewSchema.index({ restaurant: 1, user: 1, order: 1 }, { unique: true });

// Populate user data when querying reviews
reviewSchema.pre(/^find/, function (next) {
  this.populate({
    path: 'user',
    select: 'name photo',
  }).populate({
    path: 'reply.repliedBy',
    select: 'name',
  });
  next();
});

// Only show active reviews
reviewSchema.pre(/^find/, function (next) {
  this.find({ isActive: { $ne: false } });
  next();
});

// Static method to calculate average ratings
reviewSchema.statics.calcAverageRatings = async function (restaurantId) {
  const stats = await this.aggregate([
    {
      $match: { restaurant: restaurantId, isActive: { $ne: false } },
    },
    {
      $group: {
        _id: '$restaurant',
        nRating: { $sum: 1 },
        avgRating: { $avg: '$rating' },
      },
    },
  ]);

  if (stats.length > 0) {
    await mongoose.model('Restaurant').findByIdAndUpdate(restaurantId, {
      ratingsQuantity: stats[0].nRating,
      ratingsAverage: stats[0].avgRating,
    });
  } else {
    await mongoose.model('Restaurant').findByIdAndUpdate(restaurantId, {
      ratingsQuantity: 0,
      ratingsAverage: 4.5, // Default rating
    });
  }
};

// Calculate average ratings after saving
reviewSchema.post('save', function () {
  // this points to current review
  this.constructor.calcAverageRatings(this.restaurant);
});

// Calculate average ratings after updating or deleting
reviewSchema.post(/^findOneAnd/, async function (doc) {
  if (doc) {
    await doc.constructor.calcAverageRatings(doc.restaurant);
  }
});

// Prevent users from reviewing restaurants they haven't ordered from
reviewSchema.pre('save', async function (next) {
  const order = await mongoose.model('Order').findOne({
    _id: this.order,
    user: this.user,
    restaurant: this.restaurant,
    status: 'delivered',
  });

  if (!order) {
    return next(
      new AppError(
        'You can only review restaurants you have ordered from',
        400
      )
    );
  }
  next();
});

// Prevent users from updating reviews after a certain time
reviewSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate();
  
  // If this is a reply update, allow it
  if (update.$set && update.$set['reply.text'] !== undefined) {
    return next();
  }
  
  // For review updates, check the time limit (24 hours)
  this.findOne({ _id: this._conditions._id }).then((review) => {
    const timeDiff = Date.now() - review.createdAt.getTime();
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    
    if (hoursDiff > 24) {
      return next(
        new AppError('You can only update your review within 24 hours', 400)
      );
    }
    next();
  });
});

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;
