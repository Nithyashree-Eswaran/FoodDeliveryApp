const express = require('express');
const router = express.Router({ mergeParams: true });
const menuController = require('../controllers/menuController');
const { protect, restrictTo } = require('../middlewares/auth');
const { ROLES } = require('../config/roles');
const { upload, resizeImage } = require('../utils/imageUpload');

// Public routes
router
  .route('/')
  .get(menuController.getMenuItems);

router
  .route('/categories')
  .get(menuController.getMenuCategories);

router
  .route('/featured')
  .get(menuController.getFeaturedMenuItems);

router
  .route('/:id')
  .get(menuController.getMenuItem);

// Protected routes (authentication required)
router.use(protect);

// Restaurant owner and admin routes
router.use(restrictTo(ROLES.RESTAURANT_OWNER, ROLES.ADMIN));

router.post(
  '/',
  upload.single('image'),
  resizeImage('menu-items'),
  menuController.createMenuItem
);

router.patch(
  '/:id',
  upload.single('image'),
  resizeImage('menu-items'),
  menuController.updateMenuItem
);

router.delete('/:id', menuController.deleteMenuItem);

router.patch(
  '/:id/toggle-availability',
  menuController.toggleMenuItemAvailability
);

module.exports = router;
