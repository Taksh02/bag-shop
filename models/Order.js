const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        name: String,
        price: Number, // price snapshot at purchase time
        quantity: Number,
        _id: false,
      },
    ],
    totalAmount: { type: Number, required: true },
    shippingAddress: {
      line1: String, line2: String, city: String, state: String, postalCode: String, country: String,
    },
    paymentMethod: { type: String, enum: ['COD', 'CARD', 'UPI'], default: 'COD' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
