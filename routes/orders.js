const router = require('express').Router();
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { protect, adminOnly } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

router.use(protect);

// POST /api/orders/checkout   body: { shippingAddress?, paymentMethod? }
// Atomically reserves stock per item; rolls back if any item is short.
router.post('/checkout', asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
  if (!cart || cart.items.length === 0) throw httpError(400, 'Cart is empty');

  const shippingAddress = req.body.shippingAddress || req.user.address;
  if (!shippingAddress || !shippingAddress.line1 || !shippingAddress.city)
    throw httpError(400, 'Shipping address (line1, city) is required');

  const reserved = [];
  try {
    const orderItems = [];
    for (const i of cart.items) {
      const p = i.product;
      if (!p || !p.isActive) throw httpError(400, 'A product in your cart is no longer available');
      const updated = await Product.findOneAndUpdate(
        { _id: p._id, isActive: true, stock: { $gte: i.quantity } },
        { $inc: { stock: -i.quantity } },
        { new: true }
      );
      if (!updated) throw httpError(400, `Insufficient stock for "${p.name}"`);
      reserved.push({ id: p._id, qty: i.quantity });
      orderItems.push({ product: p._id, name: p.name, price: p.price, quantity: i.quantity });
    }
    const totalAmount = orderItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      totalAmount,
      shippingAddress,
      paymentMethod: req.body.paymentMethod || 'COD',
    });
    cart.items = [];
    await cart.save();
    res.status(201).json({ order });
  } catch (err) {
    for (const r of reserved) await Product.updateOne({ _id: r.id }, { $inc: { stock: r.qty } });
    throw err;
  }
}));

// GET /api/orders  -> my order history
router.get('/', asyncHandler(async (req, res) => {
  res.json({ orders: await Order.find({ user: req.user._id }).sort('-createdAt') });
}));

// ---- Admin (must be before "/:id") ----
// GET /api/orders/admin/all?status=
router.get('/admin/all', adminOnly, asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  res.json({ orders: await Order.find(filter).populate('user', 'name email').sort('-createdAt') });
}));

// PATCH /api/orders/:id/status   body: { status }
router.patch('/:id/status', adminOnly, asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!Order.schema.path('status').enumValues.includes(status)) throw httpError(400, 'Invalid status');
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError(404, 'Order not found');
  if (order.status === 'cancelled') throw httpError(400, 'Order already cancelled');
  if (status === 'cancelled')
    for (const i of order.items) await Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } });
  order.status = status;
  await order.save();
  res.json({ order });
}));

// GET /api/orders/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order || (String(order.user) !== String(req.user._id) && req.user.role !== 'admin'))
    throw httpError(404, 'Order not found');
  res.json({ order });
}));

// PATCH /api/orders/:id/cancel  (customer, only while pending)
router.patch('/:id/cancel', asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw httpError(404, 'Order not found');
  if (order.status !== 'pending') throw httpError(400, 'Only pending orders can be cancelled');
  for (const i of order.items) await Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } });
  order.status = 'cancelled';
  await order.save();
  res.json({ order });
}));

module.exports = router;
