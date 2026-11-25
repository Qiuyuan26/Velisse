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

The Express/MongoDB API lives in `backend/`. Install MongoDB locally or provide a MongoDB connection string, then start the API and frontend in separate terminals:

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

The frontend proxies `/api` requests to the backend on port 5000. API routes include `GET /api/health`, `GET /api/products`, `POST /api/auth/register`, `POST /api/auth/login`, and `POST /api/newsletter`. Products are stored in MongoDB; the current storefront catalog remains the frontend demo catalog.

## License

This project is intended for educational and personal development purposes.
