const router = require('express').Router();
const Product = require('../models/Product');
const { protect, adminOnly } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

// GET /api/products?search=&category=&brand=&minPrice=&maxPrice=&inStock=true&sort=price|-price|-createdAt&page=1&limit=12
router.get('/', asyncHandler(async (req, res) => {
  const { search, category, brand, minPrice, maxPrice, inStock, sort = '-createdAt' } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 12, 100);

  const filter = { isActive: true };
  if (search) filter.$text = { $search: search };
  if (category) filter.category = new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (brand) filter.brand = new RegExp(`^${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }
  if (inStock === 'true') filter.stock = { $gt: 0 };

  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort.replace(/,/g, ' ')).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter),
  ]);
  res.json({ page, limit, total, pages: Math.ceil(total / limit), products: items });
}));

// GET /api/products/categories
router.get('/categories', asyncHandler(async (req, res) => {
  res.json({ categories: await Product.distinct('category', { isActive: true }) });
}));

// GET /api/products/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const p = await Product.findById(req.params.id);
  if (!p || !p.isActive) throw httpError(404, 'Product not found');
  res.json({ product: p });
}));

// ---- Admin only ----
// POST /api/products
router.post('/', protect, adminOnly, asyncHandler(async (req, res) => {
  const { name, price, category } = req.body;
  if (!name || price === undefined || !category) throw httpError(400, 'name, price and category are required');
  res.status(201).json({ product: await Product.create(req.body) });
}));

// PUT /api/products/:id
router.put('/:id', protect, adminOnly, asyncHandler(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!p) throw httpError(404, 'Product not found');
  res.json({ product: p });
}));

// PATCH /api/products/:id/stock   body: { change: 10 } (add/remove) or { stock: 50 } (set)
router.patch('/:id/stock', protect, adminOnly, asyncHandler(async (req, res) => {
  const { change, stock } = req.body;
  let p;
  if (stock !== undefined) {
    if (stock < 0) throw httpError(400, 'Stock cannot be negative');
    p = await Product.findByIdAndUpdate(req.params.id, { stock }, { new: true });
  } else if (change !== undefined) {
    p = await Product.findOneAndUpdate(
      { _id: req.params.id, stock: { $gte: change < 0 ? -change : 0 } },
      { $inc: { stock: change } },
      { new: true }
    );
    if (!p) throw httpError(400, 'Product not found or stock would go negative');
  } else throw httpError(400, 'Provide "stock" or "change"');
  if (!p) throw httpError(404, 'Product not found');
  res.json({ product: p });
}));

// DELETE /api/products/:id  (soft delete)
router.delete('/:id', protect, adminOnly, asyncHandler(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!p) throw httpError(404, 'Product not found');
  res.json({ message: 'Product removed' });
}));

module.exports = router;
