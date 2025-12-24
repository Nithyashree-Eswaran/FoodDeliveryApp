const Restaurant = require('../models/restaurantModel');
const { AppError } = require('../middlewares/errorMiddleware');
const APIFeatures = require('../utils/apiFeatures');
const catchAsync = require('../utils/catchAsync');

/**
 * @desc    Get all restaurants with filtering, sorting, and pagination
 * @route   GET /api/restaurants
 * @access  Public
 */
const getAllRestaurants = catchAsync(async (req, res, next) => {
  // Execute query
  const features = new APIFeatures(Restaurant.find(), req.query)
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const restaurants = await features.query;

  res.status(200).json({
    status: 'success',
    results: restaurants.length,
    data: {
      restaurants,
    },
  });
});

/**
 * @desc    Get restaurants within a radius
 * @route   GET /api/restaurants/radius/:lat/:lng/:distance
 * @access  Public
 */
const getRestaurantsWithin = catchAsync(async (req, res, next) => {
  const { lat, lng, distance, unit = 'mi' } = req.params;
  const radius = unit === 'mi' ? distance / 3963.2 : distance / 6378.1;

  if (!lat || !lng) {
    return next(
      new AppError(
        'Please provide latitude and longitude in the format lat,lng',
        400
      )
    );
  }

  const restaurants = await Restaurant.find({
    'address.location': {
      $geoWithin: { $centerSphere: [[lng, lat], radius] },
    },
  });

  res.status(200).json({
    status: 'success',
    results: restaurants.length,
    data: {
      restaurants,
    },
  });
});

/**
 * @desc    Get single restaurant by ID or slug
 * @route   GET /api/restaurants/:id
 * @access  Public
 */
const getRestaurant = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  let query = Restaurant.findById(id);

  // Check if the ID is a valid MongoDB ObjectId
  if (!mongoose.Types.ObjectId.isValid(id)) {
    // If not a valid ObjectId, try to find by slug
    query = Restaurant.findOne({ slug: id });
  }

  const restaurant = await query.populate('reviews');

  if (!restaurant) {
    return next(new AppError('No restaurant found with that ID or slug', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      restaurant,
    },
  });
});

/**
 * @desc    Create new restaurant
 * @route   POST /api/restaurants
 * @access  Private/Restaurant Owner
 */
const createRestaurant = catchAsync(async (req, res, next) => {
  // Add user to req.body
  req.body.user = req.user.id;

  // Check if user already has a restaurant
  const existingRestaurant = await Restaurant.findOne({ user: req.user.id });
  if (existingRestaurant && req.user.role !== 'admin') {
    return next(
      new AppError('You already have a restaurant registered', 400)
    );
  }

  const restaurant = await Restaurant.create(req.body);

  res.status(201).json({
    status: 'success',
    data: {
      restaurant,
    },
  });
});

/**
 * @desc    Update restaurant
 * @route   PATCH /api/restaurants/:id
 * @access  Private/Restaurant Owner & Admin
 */
const updateRestaurant = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const restaurant = await Restaurant.findById(id);

  if (!restaurant) {
    return next(new AppError('No restaurant found with that ID', 404));
  }

  // Check if user is the owner or admin
  if (
    restaurant.user.toString() !== req.user.id &&
    req.user.role !== 'admin'
  ) {
    return next(
      new AppError('You are not authorized to update this restaurant', 403)
    );
  }

  const updatedRestaurant = await Restaurant.findByIdAndUpdate(id, req.body, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    status: 'success',
    data: {
      restaurant: updatedRestaurant,
    },
  });
});

/**
 * @desc    Delete restaurant
 * @route   DELETE /api/restaurants/:id
 * @access  Private/Restaurant Owner & Admin
 */
const deleteRestaurant = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const restaurant = await Restaurant.findById(id);

  if (!restaurant) {
    return next(new AppError('No restaurant found with that ID', 404));
  }

  // Check if user is the owner or admin
  if (
    restaurant.user.toString() !== req.user.id &&
    req.user.role !== 'admin'
  ) {
    return next(
      new AppError('You are not authorized to delete this restaurant', 403)
    );
  }

  await restaurant.remove();

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

/**
 * @desc    Get restaurant statistics
 * @route   GET /api/restaurants/stats
 * @access  Private/Admin
 */
const getRestaurantStats = catchAsync(async (req, res, next) => {
  const stats = await Restaurant.aggregate([
    {
      $match: { ratingsAverage: { $gte: 4.5 } },
    },
    {
      $group: {
        _id: { $toUpper: '$priceRange' },
        numRestaurants: { $sum: 1 },
        avgRating: { $avg: '$ratingsAverage' },
        avgPrice: { $avg: '$priceRange' },
        minPrice: { $min: '$priceRange' },
        maxPrice: { $max: '$priceRange' },
      },
    },
    {
      $sort: { avgPrice: 1 },
    },
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      stats,
    },
  });
});

/**
 * @desc    Get restaurants by owner
 * @route   GET /api/restaurants/my-restaurants
 * @access  Private/Restaurant Owner
 */
const getMyRestaurants = catchAsync(async (req, res, next) => {
  const restaurants = await Restaurant.find({ user: req.user.id });

  res.status(200).json({
    status: 'success',
    results: restaurants.length,
    data: {
      restaurants,
    },
  });
});

module.exports = {
  getAllRestaurants,
  getRestaurantsWithin,
  getRestaurant,
  createRestaurant,
  updateRestaurant,
  deleteRestaurant,
  getRestaurantStats,
  getMyRestaurants,
};
