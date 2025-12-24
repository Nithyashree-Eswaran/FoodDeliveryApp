const Order = require('../models/orderModel');
const MenuItem = require('../models/menuItemModel');
const Restaurant = require('../models/restaurantModel');
const { AppError } = require('../middlewares/errorMiddleware');
const APIFeatures = require('../utils/apiFeatures');
const catchAsync = require('../utils/catchAsync');
const { OrderStatus, PaymentStatus } = require('../config/constants');
const { sendEmail } = require('../utils/email');

/**
 * @desc    Create a new order
 * @route   POST /api/orders
 * @access  Private
 */
const createOrder = catchAsync(async (req, res, next) => {
  const { items, deliveryAddress, paymentMethod, deliveryInstructions, scheduledFor } = req.body;
  const userId = req.user.id;

  if (!items || items.length === 0) {
    return next(new AppError('Please add at least one item to your order', 400));
  }

  // Get restaurant from the first item
  const restaurant = await Restaurant.findById(items[0].restaurant);
  if (!restaurant) {
    return next(new AppError('Restaurant not found', 404));
  }

  // Verify all items belong to the same restaurant
  const invalidItems = items.some(item => item.restaurant.toString() !== restaurant._id.toString());
  if (invalidItems) {
    return next(new AppError('All items must be from the same restaurant', 400));
  }

  // Get menu items and calculate prices
  const menuItems = await MenuItem.find({
    _id: { $in: items.map(item => item.menuItem) },
    isAvailable: true,
  });

  if (menuItems.length !== items.length) {
    return next(new AppError('One or more menu items are not available', 400));
  }

  // Process order items
  let subtotal = 0;
  const orderItems = items.map(item => {
    const menuItem = menuItems.find(mi => mi._id.toString() === item.menuItem);
    
    // Calculate item total with add-ons and customizations
    const addOnsTotal = (item.addOns || []).reduce((sum, addOn) => sum + (addOn.price || 0), 0);
    const customizationsTotal = (item.customizations || []).reduce(
      (sum, custom) => sum + (custom.price || 0),
      0
    );
    
    const itemTotal = (menuItem.price + addOnsTotal + customizationsTotal) * item.quantity;
    subtotal += itemTotal;

    return {
      menuItem: menuItem._id,
      name: menuItem.name,
      quantity: item.quantity,
      price: menuItem.price,
      specialInstructions: item.specialInstructions,
      addOns: item.addOns || [],
      customizations: item.customizations || [],
      totalPrice: itemTotal,
    };
  });

  // Calculate totals
  const tax = Math.round(subtotal * 0.05 * 100) / 100; // 5% tax
  const deliveryFee = 49; // Flat delivery fee
  const totalAmount = subtotal + tax + deliveryFee;

  // Create order
  const order = await Order.create({
    user: userId,
    restaurant: restaurant._id,
    items: orderItems,
    deliveryAddress,
    paymentMethod,
    deliveryInstructions,
    scheduledFor: scheduledFor || undefined,
    subtotal,
    tax,
    deliveryFee,
    totalAmount,
    isDelivery: deliveryAddress !== undefined,
  });

  // Populate order data
  const populatedOrder = await Order.findById(order._id)
    .populate('restaurant', 'name image')
    .populate('user', 'name email phone');

  // Send order confirmation email
  await sendOrderConfirmationEmail(populatedOrder);

  res.status(201).json({
    status: 'success',
    data: {
      order: populatedOrder,
    },
  });
});

/**
 * @desc    Get all orders for the logged-in user
 * @route   GET /api/orders/my-orders
 * @access  Private
 */
const getMyOrders = catchAsync(async (req, res, next) => {
  const features = new APIFeatures(
    Order.find({ user: req.user.id }),
    req.query
  )
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const orders = await features.query
    .populate('restaurant', 'name image')
    .populate('deliveryAgent', 'name phone');

  res.status(200).json({
    status: 'success',
    results: orders.length,
    data: {
      orders,
    },
  });
});

/**
 * @desc    Get order by ID
 * @route   GET /api/orders/:id
 * @access  Private
 */
const getOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.id)
    .populate('restaurant', 'name image address phone')
    .populate('user', 'name email phone')
    .populate('deliveryAgent', 'name phone');

  if (!order) {
    return next(new AppError('No order found with that ID', 404));
  }

  // Check if user is authorized to view this order
  if (
    order.user._id.toString() !== req.user.id &&
    order.restaurant.user.toString() !== req.user.id &&
    (order.deliveryAgent && order.deliveryAgent._id.toString() !== req.user.id) &&
    req.user.role !== 'admin'
  ) {
    return next(
      new AppError('You are not authorized to view this order', 403)
    );
  }

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

/**
 * @desc    Update order status
 * @route   PATCH /api/orders/:id/status
 * @access  Private/Restaurant Owner & Admin
 */
const updateOrderStatus = catchAsync(async (req, res, next) => {
  const { status } = req.body;
  
  if (!status || !Object.values(OrderStatus).includes(status)) {
    return next(new AppError('Please provide a valid order status', 400));
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    return next(new AppError('No order found with that ID', 404));
  }

  // Check if user is authorized to update this order
  if (
    order.restaurant.toString() !== req.user.restaurant?.toString() &&
    req.user.role !== 'admin' &&
    req.user.role !== 'delivery_agent'
  ) {
    return next(
      new AppError('You are not authorized to update this order', 403)
    );
  }

  // Validate status transition
  const validTransitions = {
    [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.REJECTED],
    [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
    [OrderStatus.PREPARING]: [OrderStatus.READY_FOR_DELIVERY, OrderStatus.CANCELLED],
    [OrderStatus.READY_FOR_DELIVERY]: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.CANCELLED],
    [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  };

  if (
    validTransitions[order.status] &&
    !validTransitions[order.status].includes(status)
  ) {
    return next(
      new AppError(
        `Cannot change status from ${order.status} to ${status}`,
        400
      )
    );
  }

  // Update order status
  order.status = status;
  order.updatedBy = req.user.id;

  // Set timestamps for specific statuses
  const now = new Date();
  if (status === OrderStatus.DELIVERED) {
    order.deliveredAt = now;
  } else if (status === OrderStatus.CANCELLED) {
    order.cancelledAt = now;
    order.cancellationReason = req.body.cancellationReason;
  }

  await order.save();

  // Send status update notification
  await sendOrderStatusUpdateEmail(order);

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

/**
 * @desc    Cancel an order
 * @route   PATCH /api/orders/:id/cancel
 * @access  Private
 */
const cancelOrder = catchAsync(async (req, res, next) => {
  const order = await Order.findById(req.params.id);
  
  if (!order) {
    return next(new AppError('No order found with that ID', 404));
  }

  // Check if user is authorized to cancel this order
  if (
    order.user.toString() !== req.user.id &&
    order.restaurant.toString() !== req.user.restaurant?.toString() &&
    req.user.role !== 'admin'
  ) {
    return next(
      new AppError('You are not authorized to cancel this order', 403)
    );
  }

  // Check if order can be cancelled
  if (!order.canBeCancelled()) {
    return next(
      new AppError(
        `Order cannot be cancelled in its current state (${order.status})`,
        400
      )
    );
  }

  // Update order status
  order.status = OrderStatus.CANCELLED;
  order.cancelledAt = new Date();
  order.cancellationReason = req.body.reason || 'Cancelled by customer';
  order.updatedBy = req.user.id;

  await order.save();

  // Send cancellation notification
  await sendOrderCancellationEmail(order);

  res.status(200).json({
    status: 'success',
    data: {
      order,
    },
  });
});

/**
 * @desc    Get all orders for a restaurant
 * @route   GET /api/restaurants/:restaurantId/orders
 * @access  Private/Restaurant Owner & Admin
 */
const getRestaurantOrders = catchAsync(async (req, res, next) => {
  const { restaurantId } = req.params;
  
  // Check if restaurant exists and user is the owner
  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) {
    return next(new AppError('No restaurant found with that ID', 404));
  }

  if (
    restaurant.user.toString() !== req.user.id &&
    req.user.role !== 'admin'
  ) {
    return next(
      new AppError('You are not authorized to view these orders', 403)
    );
  }

  const features = new APIFeatures(
    Order.find({ restaurant: restaurantId }),
    req.query
  )
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const orders = await features.query
    .populate('user', 'name phone')
    .populate('deliveryAgent', 'name phone');

  res.status(200).json({
    status: 'success',
    results: orders.length,
    data: {
      orders,
    },
  });
});

// Helper function to send order confirmation email
const sendOrderConfirmationEmail = async (order) => {
  try {
    const subject = `Order Confirmation - #${order.orderNumber}`;
    const message = `Your order has been received and is being processed.\n\nOrder Details:\n${order.items
      .map(
        (item) =>
          `${item.quantity}x ${item.name} - ₹${(item.totalPrice / 100).toFixed(2)}`
      )
      .join('\n')}\n\nTotal: ₹${(order.totalAmount / 100).toFixed(2)}`;

    await sendEmail({
      email: order.user.email,
      subject,
      message,
    });
  } catch (err) {
    console.error('Error sending order confirmation email:', err);
  }
};

// Helper function to send order status update email
const sendOrderStatusUpdateEmail = async (order) => {
  try {
    const subject = `Order #${order.orderNumber} Status Update`;
    const message = `Your order status has been updated to: ${order.status}\n\nOrder: #${
      order.orderNumber
    }\nStatus: ${order.status}\n\nThank you for choosing our service!`;

    await sendEmail({
      email: order.user.email,
      subject,
      message,
    });
  } catch (err) {
    console.error('Error sending status update email:', err);
  }
};

// Helper function to send order cancellation email
const sendOrderCancellationEmail = async (order) => {
  try {
    const subject = `Order #${order.orderNumber} Cancelled`;
    const message = `Your order has been cancelled.\n\nOrder: #${
      order.orderNumber
    }\nReason: ${
      order.cancellationReason || 'No reason provided'
    }\n\nWe're sorry for any inconvenience.`;

    await sendEmail({
      email: order.user.email,
      subject,
      message,
    });
  } catch (err) {
    console.error('Error sending cancellation email:', err);
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrder,
  updateOrderStatus,
  cancelOrder,
  getRestaurantOrders,
};
