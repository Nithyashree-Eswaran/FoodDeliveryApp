const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { protect, restrictTo } = require('../middlewares/auth');
const { ROLES } = require('../config/roles');

// Apply protect middleware to all routes
router.use(protect);

// Customer routes
router
  .route('/')
  .post(restrictTo(ROLES.CUSTOMER), orderController.createOrder)
  .get(restrictTo(ROLES.CUSTOMER), orderController.getMyOrders);

router
  .route('/:id')
  .get(orderController.getOrder);

router
  .route('/:id/cancel')
  .patch(restrictTo(ROLES.CUSTOMER, ROLES.RESTAURANT_OWNER, ROLES.ADMIN), orderController.cancelOrder);

// Restaurant owner routes
router
  .route('/restaurants/:restaurantId/orders')
  .get(restrictTo(ROLES.RESTAURANT_OWNER, ROLES.ADMIN), orderController.getRestaurantOrders);

router
  .route('/:id/status')
  .patch(restrictTo(ROLES.RESTAURANT_OWNER, ROLES.ADMIN, ROLES.DELIVERY_AGENT), orderController.updateOrderStatus);

// Admin routes
router.use(restrictTo(ROLES.ADMIN));

// Add any admin-only order routes here

module.exports = router;
