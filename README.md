# Vellise – Beauty in Every Shade

Vellise is a modern and elegant makeup e-commerce website that allows customers to explore, discover, and shop for their favorite beauty products online.

## About the Project

Vellise is designed to provide a smooth and enjoyable online shopping experience for makeup enthusiasts. The website features a clean, aesthetic interface and a collection of beauty products suitable for different styles, preferences, and skin tones.

## Features

- **Product Catalog** – Browse makeup products and beauty essentials.
- **Product Categories** – Explore foundations, lipsticks, blushes, eyeshadows, and more.
- **Product Details** – View product descriptions, prices, and images.
- **Shopping Cart** – Add, remove, and manage products before checkout.
- **Search and Filter** – Easily find products based on categories or preferences.
- **Responsive Design** – Accessible across desktop, tablet, and mobile devices.
- **Elegant UI** – Modern and aesthetic design inspired by beauty and luxury.

## Brand Identity

- **Brand Name:** Vellise
- **Tagline:** Beauty in Every Shade
- **Industry:** Beauty and Cosmetics
- **Website Type:** E-commerce
- **Theme:** Elegant, feminine, modern, and minimalist

## Purpose

The purpose of Vellise is to create a convenient online platform where customers can discover and purchase makeup products while enjoying a visually appealing and user-friendly shopping experience.

## Target Audience

- Makeup enthusiasts
- Beauty beginners
- Cosmetics shoppers
- Customers looking for quality beauty products

## Future Improvements

- User registration and login
- Online payment integration
- Order tracking
- Product reviews and ratings
- Wishlist functionality
- Personalized product recommendations
- Admin dashboard for inventory management

## Project Status

Currently under development.

## Backend

The Express/MongoDB marketplace API lives in `backend/`. Install MongoDB locally or provide a MongoDB connection string, then start the API and frontend in separate terminals:

```sh
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

Set `MONGODB_URI` and a private `JWT_SECRET` in `backend/.env`. In another terminal:

```sh
cd frontend
npm install
npm run dev
```

The frontend proxies API requests and local product images to the backend on port 5000.

Run the backend's focused validation tests with `cd backend` followed by `npm test`.

### Marketplace features

- Customer, seller, and delivery-person accounts; passwords are hashed and protected routes require a JWT.
- Registration validates email and role-specific store details; passwords must be 10-72 characters with uppercase, lowercase, and a number.
- Sellers upload JPEG/PNG/WebP product images (5 MB max), manage listings and stock, confirm orders, assign delivery people, and view delivered sales/inventory analytics.
- Buyers enter their delivery address at checkout, browse seller listings, place cash-on-delivery orders, track delivery status, and cancel orders before seller approval.
- Seller approval requires a future estimated delivery date/time; buyers see that estimate and a waiting-for-rider placeholder until a delivery person is assigned.
- Delivery people see assigned deliveries, confirm pickup, update transit status, and mark delivery/COD collection.
- Buyers and sellers can message each other inside each order; conversations refresh every 5 seconds.
- Delivery people can explicitly share GPS while an assigned order is picked up/in transit. Buyers and sellers see an OpenStreetMap breadcrumb and timestamped status progress, refreshed every 10 seconds. GPS sharing requires browser permission and HTTPS (localhost is allowed); the latest 240 location points are retained per order.
- Stock is checked and reserved when an order is placed, then restored if the customer cancels before seller confirmation.

### API routes

- `GET /api/health`
- `POST /api/auth/register` (`role`: `customer`, `seller`, or `delivery`); `POST /api/auth/login`
- `GET /api/products`, `GET /api/products/:id`
- Customer: `POST /api/orders`, `GET /api/orders`, `PATCH /api/orders/:id/cancel`
- Buyer/seller on the order: `GET /api/messages/:orderId`, `POST /api/messages/:orderId`
- Seller: `/api/seller/products`, `GET /api/seller/orders`, `PATCH /api/seller/orders/:id/confirm` (estimated delivery required), `PATCH /api/seller/orders/:id/dispatch`, `/api/seller/analytics`, `/api/seller/delivery-agents`
- Delivery: `GET /api/delivery/orders`, `PATCH /api/delivery/orders/:id/status`, `PATCH /api/delivery/orders/:id/location`
- `POST /api/newsletter`

Checkout uses a fixed $5 delivery fee and cash on delivery; no external payment or courier provider is configured. Maps use public OpenStreetMap tiles (with attribution), so no map API key is needed. GPS sharing is opt-in and stops when the delivery is completed or the delivery dashboard is closed. Product uploads are stored in `backend/uploads/` for local development and are intentionally git-ignored. Delivery-person accounts can self-register in this MVP; staff approval is not implemented.

## License

This project is intended for educational and personal development purposes.
