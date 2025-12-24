const Review = require('../models/reviewModel');
const { AppError } = require('../middlewares/errorMiddleware');
const catchAsync = require('../utils/catchAsync');
const APIFeatures = require('../utils/apiFeatures');

/**
 * @desc    Get all reviews for a restaurant
 * @route   GET /api/restaurants/:restaurantId/reviews
 * @access  Public
 */
const getRestaurantReviews = catchAsync(async (req, res, next) => {
  // Check if restaurant exists
  const restaurant = await mongoose.model('Restaurant').findById(req.params.restaurantId);
  if (!restaurant) {
    return next(new AppError('No restaurant found with that ID', 404));
  }

  // Build query
  const features = new APIFeatures(
    Review.find({ restaurant: req.params.restaurantId }),
    req.query
  )
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const reviews = await features.query;

  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data: {
      reviews,
    },
  });
});

/**
 * @desc    Get a single review
 * @route   GET /api/reviews/:id
 * @access  Public
 */
const getReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new AppError('No review found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      review,
    },
  });
});

/**
 * @desc    Create a new review
 * @route   POST /api/restaurants/:restaurantId/reviews
 * @access  Private/Customer
 */
const createReview = catchAsync(async (req, res, next) => {
  // Allow nested routes
  if (!req.body.restaurant) req.body.restaurant = req.params.restaurantId;
  if (!req.body.user) req.body.user = req.user.id;
  
  // Check if the user has already reviewed this restaurant for the same order
  const existingReview = await Review.findOne({
    user: req.user.id,
    restaurant: req.params.restaurantId,
    order: req.body.order,
  });

  if (existingReview) {
    return next(
      new AppError('You have already reviewed this restaurant for this order', 400)
    );
  }

  const newReview = await Review.create(req.body);

  res.status(201).json({
    status: 'success',
    data: {
      review: newReview,
    },
  });
});

/**
 * @desc    Update a review
 * @route   PATCH /api/reviews/:id
 * @access  Private/Review Owner
 */
const updateReview = catchAsync(async (req, res, next) => {
  // 1) Find the review
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new AppError('No review found with that ID', 404));
  }

  // 2) Check if the user is the review owner or admin
  if (review.user.id !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('You are not authorized to update this review', 403)
    );
  }

  // 3) Update the review
  const updatedReview = await Review.findByIdAndUpdate(
    req.params.id,
    {
      review: req.body.review || review.review,
      rating: req.body.rating || review.rating,
    },
    {
      new: true,
      runValidators: true,
    }
  );

  res.status(200).json({
    status: 'success',
    data: {
      review: updatedReview,
    },
  });
});

/**
 * @desc    Delete a review (soft delete)
 * @route   DELETE /api/reviews/:id
 * @access  Private/Review Owner & Admin
 */
const deleteReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new AppError('No review found with that ID', 404));
  }

  // Check if the user is the review owner or admin
  if (review.user.id !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('You are not authorized to delete this review', 403)
    );
  }

  // Soft delete
  review.isActive = false;
  await review.save({ validateBeforeSave: false });

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

/**
 * @desc    Add a reply to a review (Restaurant Owner)
 * @route   POST /api/reviews/:id/reply
 * @access  Private/Restaurant Owner
 */
const addReplyToReview = catchAsync(async (req, res, next) => {
  const { text } = req.body;
  
  if (!text) {
    return next(new AppError('Please provide a reply text', 400));
  }

  const review = await Review.findById(req.params.id);

  if (!review) {
    return next(new AppError('No review found with that ID', 404));
  }

  // Check if the user is the restaurant owner or admin
  const restaurant = await mongoose.model('Restaurant').findById(review.restaurant);
  if (restaurant.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('Only the restaurant owner can reply to this review', 403)
    );
  }

  // Add the reply
  review.reply = {
    text,
    repliedBy: req.user.id,
    repliedAt: Date.now(),
  };

  await review.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    data: {
      review,
    },
  });
});

/**
 * @desc    Get all reviews for the current user
 * @route   GET /api/users/me/reviews
 * @access  Private
 */
const getMyReviews = catchAsync(async (req, res, next) => {
  const reviews = await Review.find({ user: req.user.id })
    .populate({
      path: 'restaurant',
      select: 'name image',
    })
    .sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data: {
      reviews,
    },
  });
});

module.exports = {
  getRestaurantReviews,
  getReview,
  createReview,
  updateReview,
  deleteReview,
  addReplyToReview,
  getMyReviews,
};
