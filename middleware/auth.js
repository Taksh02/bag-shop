const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

exports.protect = asyncHandler(async (req, res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) throw httpError(401, 'Not authorized, token missing');
  let decoded;
  try {
    decoded = jwt.verify(h.split(' ')[1], process.env.JWT_SECRET);
  } catch {
    throw httpError(401, 'Invalid or expired token');
  }
  const user = await User.findById(decoded.id);
  if (!user) throw httpError(401, 'User no longer exists');
  req.user = user;
  next();
});

exports.adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return next(httpError(403, 'Admin access only'));
  next();
};
