export type Category =
  | "Face"
  | "Lips"
  | "Eyes"
  | "Eyeshadow"
  | "Eyeliner"
  | "Mascara"
  | "Lash Clusters"
  | "Tools";

export type Product = {
  id: number | string;
  name: string;
  description: string;
  category: Category;
  price: number;
  image: string;
  imageAlt: string;
  badge?: string;
  tone: string;
  stock?: number;
  sellerId?: string;
  sellerName?: string;
};

export type Account = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "seller" | "delivery";
  storeName?: string;
};

export type MarketplaceOrder = {
  _id: string;
  items: Array<{ name: string; quantity: number; unitPrice: number; image: string }>;
  deliveryAddress: {
    name: string;
    phone: string;
    addressLine: string;
    city: string;
    region: string;
    postalCode: string;
  };
  subtotal: number;
  deliveryFee: number;
  total: number;
  estimatedDeliveryAt?: string | null;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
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
  seller?: { storeName?: string };
  deliveryAgent?: { name: string };
}

export type DeliveryLocation = {
  latitude: number;
  longitude: number;
  recordedAt: string;
};
