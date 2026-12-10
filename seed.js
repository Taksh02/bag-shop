require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Product = require('./models/Product');

const img = (t) => `https://placehold.co/600x600/222/fff?text=${encodeURIComponent(t)}`;
const products = [
  ['Milano Leather Tote', 'Tote', 'Veloura', 8499, 25, 'Full-grain Italian leather tote with suede lining.'],
  ['Aria Crossbody', 'Handbag', 'Veloura', 5999, 40, 'Compact crossbody with adjustable gold-tone strap.'],
  ['Nomad Travel Duffel', 'Travel', 'Corvo', 11999, 12, 'Weekender duffel with water-resistant canvas and leather trim.'],
  ['Urban Commuter Backpack', 'Backpack', 'Corvo', 6499, 35, 'Padded 16" laptop compartment, anti-theft back pocket.'],
  ['Elena Satchel', 'Handbag', 'Maison Reya', 9899, 18, 'Structured satchel with detachable shoulder strap.'],
  ['Slate Clutch', 'Clutch', 'Maison Reya', 3499, 50, 'Evening clutch in matte vegan leather.'],
  ['Ridge Messenger Bag', 'Messenger', 'Corvo', 7299, 22, 'Waxed canvas messenger with quick-release buckles.'],
  ['Aurora Mini Bucket', 'Handbag', 'Veloura', 4799, 30, 'Mini bucket bag with drawstring closure.'],
].map(([name, category, brand, price, stock, description], i) => ({
  name, category, brand, price, stock, description, sku: `BAG-${1001 + i}`, images: [img(name)],
}));

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Product.deleteMany({});
  await Product.insertMany(products);
  if (!(await User.findOne({ email: 'admin@bagshop.com' })))
    await User.create({ name: 'Admin', email: 'admin@bagshop.com', password: 'admin123', role: 'admin' });
  console.log(`Seeded ${products.length} products. Admin → admin@bagshop.com / admin123`);
  process.exit(0);
})();
