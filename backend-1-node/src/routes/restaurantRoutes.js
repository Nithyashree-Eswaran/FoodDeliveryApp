const express = require('express');
const router = express.Router();
const restaurantController = require('../controllers/restaurantController');
const authController = require('../controllers/authController');
const { restrictTo, protect } = require('../middlewares/auth');
const { ROLES } = require('../config/roles');

// Public routes (no authentication required)
router
  .route('/')
  .get(restaurantController.getAllRestaurants);

router
  .route('/radius/:lat/:lng/:distance')
  .get(restaurantController.getRestaurantsWithin);

router
  .route('/:id')
  .get(restaurantController.getRestaurant);

// Protected routes (authentication required)
router.use(protect);

// Restaurant owner routes
router
  .route('/my-restaurants')
  .get(restaurantController.getMyRestaurants);

router
  .route('/')
  .post(
    restrictTo(ROLES.RESTAURANT_OWNER, ROLES.ADMIN),
    restaurantController.createRestaurant
  );

router
  .route('/:id')
  .patch(
    restrictTo(ROLES.RESTAURANT_OWNER, ROLES.ADMIN),
    restaurantController.updateRestaurant
  )
  .delete(
    restrictTo(ROLES.RESTAURANT_OWNER, ROLES.ADMIN),
    restaurantController.deleteRestaurant
  );

// Admin only routes
router.use(restrictTo(ROLES.ADMIN));

router
  .route('/stats')
  .get(restaurantController.getRestaurantStats);

module.exports = router;
