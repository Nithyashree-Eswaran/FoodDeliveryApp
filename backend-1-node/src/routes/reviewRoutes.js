const express = require('express');
const router = express.Router({ mergeParams: true });
const reviewController = require('../controllers/reviewController');
const { protect, restrictTo } = require('../middlewares/auth');
const { ROLES } = require('../config/roles');

// All routes below this middleware require authentication
router.use(protect);

// Nested routes
// POST /api/restaurants/:restaurantId/reviews
// GET /api/restaurants/:restaurantId/reviews
router
  .route('/')
  .get(reviewController.getRestaurantReviews)
  .post(
    restrictTo(ROLES.CUSTOMER),
    reviewController.createReview
  );

// Routes for a specific review
router
  .route('/:id')
  .get(reviewController.getReview)
  .patch(
    restrictTo(ROLES.CUSTOMER, ROLES.ADMIN),
    reviewController.updateReview
  )
  .delete(
    restrictTo(ROLES.CUSTOMER, ROLES.ADMIN),
    reviewController.deleteReview
  );

// Add reply to a review (Restaurant Owner)
router.post(
  '/:id/reply',
  restrictTo(ROLES.RESTAURANT_OWNER, ROLES.ADMIN),
  reviewController.addReplyToReview
);

// Get current user's reviews
router.get(
  '/users/me/reviews',
  restrictTo(ROLES.CUSTOMER, ROLES.RESTAURANT_OWNER, ROLES.ADMIN),
  reviewController.getMyReviews
);

module.exports = router;
