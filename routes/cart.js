const router = require('express').Router();
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { protect } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

router.use(protect);

async function buildCart(userId) {
  const cart = (await Cart.findOne({ user: userId }).populate('items.product')) || { items: [] };
  const items = cart.items
    .filter((i) => i.product && i.product.isActive)
    .map((i) => ({
      product: i.product,
      quantity: i.quantity,
      lineTotal: i.product.price * i.quantity,
    }));
  const totalAmount = items.reduce((s, i) => s + i.lineTotal, 0);
  return { items, totalItems: items.reduce((s, i) => s + i.quantity, 0), totalAmount };
}

// GET /api/cart
router.get('/', asyncHandler(async (req, res) => res.json(await buildCart(req.user._id))));

// POST /api/cart/items   body: { productId, quantity }
router.post('/items', asyncHandler(async (req, res) => {
  const { productId, quantity = 1 } = req.body;
  const qty = parseInt(quantity);
  if (!productId || !(qty >= 1)) throw httpError(400, 'productId and a valid quantity are required');
  const product = await Product.findById(productId);
  if (!product || !product.isActive) throw httpError(404, 'Product not found');

  let cart = await Cart.findOne({ user: req.user._id });
  if (!cart) cart = new Cart({ user: req.user._id, items: [] });
  const existing = cart.items.find((i) => i.product.equals(productId));
  const newQty = (existing ? existing.quantity : 0) + qty;
  if (newQty > product.stock) throw httpError(400, `Only ${product.stock} in stock`);
  if (existing) existing.quantity = newQty;
  else cart.items.push({ product: productId, quantity: qty });
  await cart.save();
  res.status(201).json(await buildCart(req.user._id));
}));

// PUT /api/cart/items/:productId   body: { quantity }  (0 removes)
router.put('/items/:productId', asyncHandler(async (req, res) => {
  const qty = parseInt(req.body.quantity);
  if (isNaN(qty) || qty < 0) throw httpError(400, 'Valid quantity required');
  const cart = await Cart.findOne({ user: req.user._id });
  const item = cart?.items.find((i) => i.product.equals(req.params.productId));
  if (!item) throw httpError(404, 'Item not in cart');
  if (qty === 0) cart.items = cart.items.filter((i) => i !== item);
  else {
    const product = await Product.findById(req.params.productId);
    if (!product || qty > product.stock) throw httpError(400, `Only ${product?.stock ?? 0} in stock`);
    item.quantity = qty;
  }
  await cart.save();
  res.json(await buildCart(req.user._id));
}));

// DELETE /api/cart/items/:productId
router.delete('/items/:productId', asyncHandler(async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $pull: { items: { product: req.params.productId } } });
  res.json(await buildCart(req.user._id));
}));

// DELETE /api/cart
router.delete('/', asyncHandler(async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
  res.json(await buildCart(req.user._id));
}));

module.exports = router;
