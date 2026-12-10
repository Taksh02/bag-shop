const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
const safe = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, phone: u.phone, address: u.address });

// POST /api/auth/register
router.post('/register', asyncHandler(async (req, res) => {
  const { name, email, password, phone, address } = req.body;
  if (!name || !email || !password) throw httpError(400, 'name, email and password are required');
  if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters');
  if (await User.findOne({ email: email.toLowerCase() })) throw httpError(409, 'Email already registered');
  const user = await User.create({ name, email, password, phone, address }); // role always "customer"
  res.status(201).json({ token: sign(user._id), user: safe(user) });
}));

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw httpError(400, 'email and password are required');
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw httpError(401, 'Invalid email or password');
  res.json({ token: sign(user._id), user: safe(user) });
}));

// GET /api/auth/me
router.get('/me', protect, (req, res) => res.json({ user: safe(req.user) }));

// PUT /api/auth/me  (update profile / address)
router.put('/me', protect, asyncHandler(async (req, res) => {
  const { name, phone, address } = req.body;
  if (name) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (address) req.user.address = address;
  await req.user.save();
  res.json({ user: safe(req.user) });
}));

module.exports = router;
