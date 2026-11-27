export type Category =
  | "Face"
  | "Lips"
  | "Eyeshadow"
  | "Eyeliner"
  | "Mascara"
  | "Lash Clusters"
  | "Tools";

export type ProductVariant = {
  _id: string;
  name: string;
  image: string;
  stock: number;
};

export type Product = {
  id: number | string;
  name: string;
  description: string;
  category: Category;
  price: number;
  image: string;
  images?: string[];
  imageAlt: string;
  badge?: string;
  tone: string;
  stock?: number;
  variants?: ProductVariant[];
  sellerId?: string;
  sellerName?: string;
};

export type Account = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "seller" | "delivery" | "admin";
  storeName?: string;
  phone?: string;
  verificationStatus?: "not_required" | "pending" | "approved" | "rejected";
  verificationNote?: string;
};

export type ShippingAddress = {
  name: string;
  phone: string;
  addressLine: string;
  city: string;
  region: string;
  postalCode: string;
};

export type CustomerProfile = Account & {
  shippingAddress: ShippingAddress | null;
};

export type MarketplaceOrder = {
  _id: string;
  items: Array<{ name: string; variantName?: string; quantity: number; unitPrice: number; image: string }>;
  deliveryAddress: {
    name: string;
    phone: string;
    addressLine: string;
    city: string;
    region: string;
    postalCode: string;
  };
  subtotal: number;
  voucherCode?: string;
  discountAmount?: number;
  deliveryFee: number;
  total: number;
  refundedCents?: number;
  estimatedDeliveryAt?: string | null;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  sellerPayoutAmount?: number;
  sellerPayoutStatus?: string;
  createdAt: string;
  tracking?: {
    currentLocation?: DeliveryLocation | null;
    locationHistory?: DeliveryLocation[];
  };
  statusHistory?: Array<{
    status: string;
    occurredAt: string;
    actor?: { name: string; role: string };
  }>;
  customer?: { name: string; email?: string };
  seller?: { _id?: string; storeName?: string };
  deliveryAgent?: { _id?: string; name: string; phone?: string };
}

export type DeliveryLocation = {
  latitude: number;
  longitude: number;
  recordedAt: string;
};
