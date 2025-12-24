const MenuItem = require('../models/menuItemModel');
const Restaurant = require('../models/restaurantModel');
const { AppError } = require('../middlewares/errorMiddleware');
const APIFeatures = require('../utils/apiFeatures');
const catchAsync = require('../utils/catchAsync');

/**
 * @desc    Get all menu items with filtering, sorting, and pagination
 * @route   GET /api/restaurants/:restaurantId/menu
 * @access  Public
 */
const getMenuItems = catchAsync(async (req, res, next) => {
  // Check if restaurant exists
  const restaurant = await Restaurant.findById(req.params.restaurantId);
  if (!restaurant) {
    return next(new AppError('No restaurant found with that ID', 404));
  }

  // Filter by restaurant and build query
  const filter = { restaurant: req.params.restaurantId };
  
  // Only show available items for non-admin users
  if (!req.user || req.user.role !== 'admin') {
    filter.isAvailable = true;
  }

  const features = new APIFeatures(MenuItem.find(filter), req.query)
    .filter()
    .sort()
    .limitFields()
    .paginate()
    .filterByCategory()
    .filterByDietary()
    .search(['name', 'description']);

  const menuItems = await features.query;

  res.status(200).json({
    status: 'success',
    results: menuItems.length,
    data: {
      menuItems,
    },
  });
});

/**
 * @desc    Get a single menu item
 * @route   GET /api/menu-items/:id
 * @access  Public
 */
const getMenuItem = catchAsync(async (req, res, next) => {
  const query = MenuItem.findById(req.params.id);
  
  // Populate restaurant details for non-admin users
  if (!req.user || req.user.role !== 'admin') {
    query.populate('restaurant', 'name image');
  }
  
  const menuItem = await query;

  if (!menuItem) {
    return next(new AppError('No menu item found with that ID', 404));
  }

  // Check if item is available for non-admin users
  if ((!req.user || req.user.role !== 'admin') && !menuItem.isAvailable) {
    return next(new AppError('This menu item is not available', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      menuItem,
    },
  });
});

/**
 * @desc    Create a new menu item
 * @route   POST /api/restaurants/:restaurantId/menu
 * @access  Private/Restaurant Owner & Admin
 */
const createMenuItem = catchAsync(async (req, res, next) => {
  // Check if restaurant exists and user is the owner
  const restaurant = await Restaurant.findById(req.params.restaurantId);
  if (!restaurant) {
    return next(new AppError('No restaurant found with that ID', 404));
  }

  // Check if user is the restaurant owner or admin
  if (restaurant.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('You are not authorized to add items to this menu', 403)
    );
  }

  // Set the restaurant and creator
  req.body.restaurant = req.params.restaurantId;
  req.body.createdBy = req.user.id;

  // Create the menu item
  const newMenuItem = await MenuItem.create(req.body);

  res.status(201).json({
    status: 'success',
    data: {
      menuItem: newMenuItem,
    },
  });
});

/**
 * @desc    Update a menu item
 * @route   PATCH /api/menu-items/:id
 * @access  Private/Restaurant Owner & Admin
 */
const updateMenuItem = catchAsync(async (req, res, next) => {
  // 1) Find the menu item
  const menuItem = await MenuItem.findById(req.params.id);
  if (!menuItem) {
    return next(new AppError('No menu item found with that ID', 404));
  }

  // 2) Check if the user is the restaurant owner or admin
  const restaurant = await Restaurant.findById(menuItem.restaurant);
  if (restaurant.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('You are not authorized to update this menu item', 403)
    );
  }

  // 3) Update the menu item
  const updatedMenuItem = await MenuItem.findByIdAndUpdate(
    req.params.id,
    {
      ...req.body,
      updatedBy: req.user.id,
    },
    {
      new: true,
      runValidators: true,
    }
  );

  res.status(200).json({
    status: 'success',
    data: {
      menuItem: updatedMenuItem,
    },
  });
});

/**
 * @desc    Delete a menu item
 * @route   DELETE /api/menu-items/:id
 * @access  Private/Restaurant Owner & Admin
 */
const deleteMenuItem = catchAsync(async (req, res, next) => {
  // 1) Find the menu item
  const menuItem = await MenuItem.findById(req.params.id);
  if (!menuItem) {
    return next(new AppError('No menu item found with that ID', 404));
  }

  // 2) Check if the user is the restaurant owner or admin
  const restaurant = await Restaurant.findById(menuItem.restaurant);
  if (restaurant.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('You are not authorized to delete this menu item', 403)
    );
  }

  // 3) Delete the menu item
  await MenuItem.findByIdAndDelete(req.params.id);

  res.status(204).json({
    status: 'success',
    data: null,
  });
});

/**
 * @desc    Get menu categories for a restaurant
 * @route   GET /api/restaurants/:restaurantId/menu/categories
 * @access  Public
 */
const getMenuCategories = catchAsync(async (req, res, next) => {
  const categories = await MenuItem.aggregate([
    {
      $match: { restaurant: mongoose.Types.ObjectId(req.params.restaurantId) },
    },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
      },
    },
    {
      $project: {
        name: '$_id',
        count: 1,
        _id: 0,
      },
    },
    {
      $sort: { name: 1 },
    },
  ]);

  res.status(200).json({
    status: 'success',
    results: categories.length,
    data: {
      categories,
    },
  });
});

/**
 * @desc    Toggle menu item availability
 * @route   PATCH /api/menu-items/:id/toggle-availability
 * @access  Private/Restaurant Owner & Admin
 */
const toggleMenuItemAvailability = catchAsync(async (req, res, next) => {
  // 1) Find the menu item
  const menuItem = await MenuItem.findById(req.params.id);
  if (!menuItem) {
    return next(new AppError('No menu item found with that ID', 404));
  }

  // 2) Check if the user is the restaurant owner or admin
  const restaurant = await Restaurant.findById(menuItem.restaurant);
  if (restaurant.user.toString() !== req.user.id && req.user.role !== 'admin') {
    return next(
      new AppError('You are not authorized to update this menu item', 403)
    );
  }

  // 3) Toggle the availability
  menuItem.isAvailable = !menuItem.isAvailable;
  menuItem.updatedBy = req.user.id;
  await menuItem.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    data: {
      menuItem,
    },
  });
});

/**
 * @desc    Get featured menu items for a restaurant
 * @route   GET /api/restaurants/:restaurantId/menu/featured
 * @access  Public
 */
const getFeaturedMenuItems = catchAsync(async (req, res, next) => {
  const { limit = 10, page = 1 } = req.query;
  const skip = (page - 1) * limit;

  const menuItems = await MenuItem.find({
    restaurant: req.params.restaurantId,
    isAvailable: true,
    isFeatured: true,
  })
    .skip(skip)
    .limit(parseInt(limit))
    .sort('name');

  res.status(200).json({
    status: 'success',
    results: menuItems.length,
    data: {
      menuItems,
    },
  });
});

module.exports = {
  getMenuItems,
  getMenuItem,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  getMenuCategories,
  toggleMenuItemAvailability,
  getFeaturedMenuItems,
};
