# Premium Bag Shop Backend

E-commerce backend: **Node.js + Express.js + MongoDB (Mongoose)**, JWT auth, with a working frontend served from `/public`.

## Setup
```bash
npm install
cp .env.example .env     # set MONGO_URI and JWT_SECRET
npm run seed             # 8 sample bags + admin (admin@bagshop.com / admin123)
npm start                # http://localhost:5000  (frontend + API)
```

## Modules
| Requirement | Implementation |
|---|---|
| Products & Inventory | `models/Product.js`, `routes/products.js` – catalog API with search, filter, sort, pagination; admin CRUD; stock add/set endpoint |
| Cart & Orders | `routes/cart.js` (add, update qty, remove, clear), `routes/orders.js` (checkout, history, cancel) |
| User Data | `models/User.js`, `routes/auth.js` – register, login, profile; order history per user |
| Frontend ↔ Backend | `public/index.html` calls the REST API with fetch + JWT; CORS enabled |

## Inventory logic
Checkout atomically decrements stock using `findOneAndUpdate({stock: {$gte: qty}})`, so two buyers can't oversell. If any item fails, previous reservations are rolled back. Cancelling an order restocks items.

## API
Auth header: `Authorization: Bearer <token>`

**Auth**
- `POST /api/auth/register` `{name,email,password}`
- `POST /api/auth/login` `{email,password}`
- `GET /api/auth/me` · `PUT /api/auth/me`

**Products**
- `GET /api/products?search=&category=&brand=&minPrice=&maxPrice=&inStock=true&sort=-price&page=1&limit=12`
- `GET /api/products/categories` · `GET /api/products/:id`
- Admin: `POST /api/products` · `PUT /api/products/:id` · `PATCH /api/products/:id/stock` `{change:10}` or `{stock:50}` · `DELETE /api/products/:id`

**Cart** (auth)
- `GET /api/cart` · `POST /api/cart/items` `{productId,quantity}` · `PUT /api/cart/items/:productId` `{quantity}` · `DELETE /api/cart/items/:productId` · `DELETE /api/cart`

**Orders** (auth)
- `POST /api/orders/checkout` `{shippingAddress:{line1,city,state,postalCode}, paymentMethod:"COD|UPI|CARD"}`
- `GET /api/orders` · `GET /api/orders/:id` · `PATCH /api/orders/:id/cancel`
- Admin: `GET /api/orders/admin/all?status=` · `PATCH /api/orders/:id/status` `{status}`

## Folder structure
```
server.js  seed.js  .env.example
models/  routes/  middleware/  utils/  public/
```
