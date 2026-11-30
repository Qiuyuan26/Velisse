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

Set `MONGODB_URI` and a private `JWT_SECRET` in `backend/.env`. For production email delivery, also configure a [Resend](https://resend.com) API key as `RESEND_API_KEY`, a verified sender as `EMAIL_FROM`, and the storefront origin as `PUBLIC_APP_URL`.

When running `npm run dev`, if Resend is not configured, the backend prints verification and password-reset links to its terminal for local testing only. This fallback is disabled in production and on Vercel. Set `PUBLIC_APP_URL=http://localhost:5173` locally to generate localhost links. In another terminal:

```sh
cd frontend
npm install
npm run dev
```

To restore the default catalog, run `npm run seed` from `backend/`. This creates the login `seller@vellise.local` and adds any missing default listings under the `Vellise Beauty` store without overwriting existing products. Optionally set `SEED_SELLER_PASSWORD` in `backend/.env` to choose its password; if unset, the script generates a password and prints it once. Save that password to sign in as the seller. The seed command is safe to rerun.

The frontend serves checked-in catalog images locally and proxies API requests and seller uploads to the backend on port 5000. The backend must be running for products, accounts, and other marketplace features; if it is unavailable, the page displays a clear API connection message.

## Deployment configuration

The Vercel deployment uses two projects deployed from this repository:

1. Create the frontend project with the repository root as its Root Directory. The root `vercel.json` builds `frontend/`, publishes `frontend/dist/`, and copies the checked-in catalog images into the frontend output.
2. Create the API project for `backend/`. The `api/[...path].js` Vercel function forwards API requests to the Express app in `src/app.js`; MongoDB initialization runs on the first API request and is reused across warm invocations.
3. Set `VITE_API_URL` in the frontend project's Production environment to the API project's public origin (for example, `https://vellise-api.vercel.app`, with no trailing slash). This is a build-time setting. Set `VITE_GOOGLE_MAPS_API_KEY` there if delivery maps are enabled.
4. Set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the API project's Production environment. For email verification and password recovery, also set `RESEND_API_KEY`, `EMAIL_FROM` to a sender verified by Resend, and `PUBLIC_APP_URL` to the frontend project's public origin. Set `CLIENT_ORIGIN` to the frontend project's public origin. Multiple allowed frontend origins can be separated with commas. Never upload or commit local `.env` files; add production values through Vercel's environment settings. Vercel supplies `PORT` for local server processes.

For other hosts, build the frontend with `VITE_API_URL` set to the backend's public origin. The backend must set `MONGODB_URI` to a reachable MongoDB database, `JWT_SECRET` to a long private secret, and `CLIENT_ORIGIN` to the frontend's public origin.

The frontend build copies the checked-in catalog images from the repository's `images/` directory into its static output. Seller product photos and buyer report evidence are stored as image bytes in MongoDB's `media_assets` collection; private identity documents are stored in `verification_documents`. On backend startup (or its first Vercel API request), legacy product and verification files are migrated to MongoDB, so keep `UPLOADS_DIR` and `PRIVATE_UPLOADS_DIR` available until the migration completes. Missing legacy files are logged and their database references are left unchanged. Copy `frontend/.env.example` to `frontend/.env` for local settings and use `backend/.env.example` as the backend environment template. Never commit real secrets or production connection strings.

Run the backend's focused validation tests with `cd backend` followed by `npm test`.

### Marketplace features

- Customer, seller, and delivery-person accounts; passwords are hashed and protected routes require a JWT.
- New accounts must verify their email before logging in. Verification links expire after 24 hours; password reset links expire after 30 minutes and are single-use. Email delivery uses Resend and requires `RESEND_API_KEY`, `EMAIL_FROM`, and `PUBLIC_APP_URL` in the backend environment.
- Registration validates email and role-specific details; sellers need a store name and delivery riders need a phone number. Sellers and riders submit a JPG, PNG, or PDF identity/business document (10 MB max) and remain pending until admin review. Document files are kept in private storage, outside public uploads. Biometric data is not collected.
- Sellers upload JPEG/PNG/WebP product images (5 MB each, up to 8 shade images per listing); shade options have their own names and stock. Buyers select the shade from the product card, and the selected shade is saved to the order. Active listings appear in the public storefront and refresh for buyers/guests. Sellers manage stock, confirm orders, assign delivery people, and view sales/inventory analytics.
- The optional seed command restores the 52 default demo products under the `seller@vellise.local` demo seller.
- Buyers can view their account details, save an editable shipping address for checkout, browse seller listings, place cash-on-delivery orders, track delivery status, and cancel orders before seller approval.
- Buyers can apply `HELLOVELLise` to their first successful order for 10% off the item subtotal (the ₱50 standard delivery fee is not discounted). Cancelled orders release the voucher; the backend validates usage and calculates the final total.
- Seller approval requires a future estimated delivery date/time; buyers see that estimate and a waiting-for-rider placeholder until a delivery person is assigned.
- Approved delivery riders see assigned deliveries, confirm pickup, update transit status, and mark delivery/COD collection. Seller listing, dispatch, and rider delivery actions are gated until approval.
- Buyers can report the seller or assigned rider connected to an order, optionally attaching a JPEG, PNG, or WebP photo (5 MB max). Reports and their text fields are stored in MongoDB; evidence photos are private and available only to admins. For a seller report, an admin can message the seller, record a response deadline, confirm a fake product from the reported order after the deadline, deactivate the seller (soft-disable login and hide listings), and review other affected orders. Admins can record manual refunds after paying buyers outside Velisse; each order's total refunds are capped at the amount paid and recorded in MongoDB.
- Admin accounts cannot be created through public signup. Configure the first admin with `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`; an authenticated admin can create additional admin accounts and review documents and reports. New verification files are stored in MongoDB, and legacy files are migrated at API startup.
- Buyers, sellers, and assigned delivery riders have Messages tabs with per-order conversations; riders can contact the seller for assigned orders. Open conversations refresh every 5 seconds, and a buyer bell shows unread private and order messages until each conversation is opened.
- Delivery people can explicitly share GPS while an assigned order is picked up/in transit. Buyers and sellers see a Google Maps route and timestamped status progress, refreshed every 10 seconds. GPS sharing requires browser permission and HTTPS (localhost is allowed); the latest 240 location points are retained per order.
- Stock is checked and reserved when an order is placed, then restored if the customer cancels before seller confirmation.

### API routes

- `GET /api/health`
- `POST /api/auth/register` (`role`: `customer`, `seller`, or `delivery`; sellers/riders upload `verificationDocument` as multipart form data); `POST /api/auth/login`; `POST /api/auth/verify-email`; `POST /api/auth/resend-verification`; `POST /api/auth/forgot-password`; `POST /api/auth/reset-password`; `GET /api/auth/verification-document` (seller/rider owner only); `POST /api/auth/verification-document` (resubmit after rejection)
- `GET /api/products`, `GET /api/products/:id`, `GET /api/product-images/:id`
- Customer: `POST /api/orders` (optional `voucherCode`), `GET /api/orders`, `PATCH /api/orders/:id/cancel` (cash-on-delivery only, before rider pickup)
- Customer: `GET /api/profile`, `PATCH /api/profile/shipping-address`
- Buyer/seller on the order: `GET /api/messages/:orderId`, `POST /api/messages/:orderId`
- Private admin conversations: `GET /api/private-messages`, `GET/POST /api/private-messages/:userId`. Admins can start private conversations with buyers, sellers, and riders; recipients can reply in their Messages tab.
- Seller: `/api/seller/products`, `GET /api/seller/orders`, `PATCH /api/seller/orders/:id/confirm` (estimated delivery required), `PATCH /api/seller/orders/:id/dispatch`, `/api/seller/analytics`, `/api/seller/delivery-agents`
- Delivery: `GET /api/delivery/orders`, `PATCH /api/delivery/orders/:id/status`, `PATCH /api/delivery/orders/:id/location`
- Buyer reports: `POST /api/reports` (multipart form fields with optional `evidenceImage`)
- Admin (admin JWT required): `GET /api/admin/verifications`, `GET /api/admin/verifications/:id/document`, `PATCH /api/admin/verifications/:id`, `GET /api/admin/reports`, `GET /api/admin/reports/:id/evidence`, `PUT /api/admin/reports/:id/seller-deadline`, `POST /api/admin/reports/:id/confirm-fake`, `POST /api/admin/reports/:id/deactivate-seller`, `GET /api/admin/reports/:id/affected-orders`, `POST /api/admin/reports/:id/orders/:orderId/refunds`, `PATCH /api/admin/reports/:id`, `GET/POST /api/admin/admins`, `DELETE /api/admin/admins/:id` (soft-disable an added admin). Admins can send private messages to buyers, sellers, and riders.
- `POST /api/newsletter`

All product and order amounts are displayed in Philippine pesos (PHP). Checkout supports cash on delivery and GCash through PayMongo hosted checkout. Add `PAYMONGO_SECRET_KEY` and `PAYMONGO_WEBHOOK_SECRET` to the backend environment; configure PayMongo to send `checkout_session.payment.paid` events to `/api/webhooks/paymongo`. This implementation accepts test-mode keys only. Payment details are entered on PayMongo, never stored by Velisse. Passwords are stored only as hashes; other submitted account, order, message, listing, newsletter, and report data is persisted through MongoDB models. The app does not persist transient form drafts or raw payment credentials. A verified payment appears in the seller pending settlement total; this app does not automatically transfer funds to seller bank/e-wallet accounts, so production marketplace payouts need an approved payout/transfer flow and seller onboarding. Delivery uses a flat ₱50 standard fee; no external courier rate API is configured. Delivery maps use the Google Maps JavaScript API; set `VITE_GOOGLE_MAPS_API_KEY` in `frontend/.env.local` for local development and as a frontend build environment variable in production. Enable the Maps JavaScript, Geocoding, and Routes APIs in the same Google Cloud project; restrict the key to the app HTTP referrers ([Google setup guide](https://developers.google.com/maps/documentation/javascript/get-api-key)). The buyer and seller map shows the rider last GPS location, animates between received GPS updates, marks the buyer address, and draws the road route. GPS sharing is opt-in and stops when the delivery is completed or the delivery dashboard is closed. User-uploaded product images are served from MongoDB and public storefront assets remain in the checked-in `images/` directory. Verification documents are served only through authenticated admin or document-owner endpoints; report photos are admin-only.

Government ID and verification documents are sensitive personal information. Deployments should use access-controlled persistent storage, HTTPS, limited administrator access, and a retention/deletion policy appropriate to local requirements. The MVP provides private file access controls and admin review but does not perform biometric identity checks or connect to a third-party identity verification provider.

## License

This project is intended for educational and personal development purposes.
