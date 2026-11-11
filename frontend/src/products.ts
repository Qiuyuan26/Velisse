export type Category = "Face" | "Lips" | "Eyes" | "Tools";

export type Product = {
  id: number;
  name: string;
  description: string;
  category: Category;
  price: number;
  image: string;
  imageAlt: string;
  badge?: string;
  tone: string;
};

export const products: Product[] = [
  {
    id: 1,
    name: "Soft Focus Skin Tint",
    description: "Buildable, breathable coverage",
    category: "Face",
    price: 32,
    image:
      "https://images.unsplash.com/photo-1631730359585-38a4935cbec4?auto=format&fit=crop&w=900&q=85",
    imageAlt: "Minimal makeup bottles arranged in warm natural light",
    badge: "Bestseller",
    tone: "rose",
  },
  {
    id: 2,
    name: "Petal Cream Blush",
    description: "A soft flush that melts in",
    category: "Face",
    price: 24,
    image:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=85",
    imageAlt: "A collection of makeup products in a soft pink palette",
    tone: "peach",
  },
  {
    id: 3,
    name: "Cloud Kiss Lip Oil",
    description: "Comforting shine, never sticky",
    category: "Lips",
    price: 19,
    image:
      "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=85",
    imageAlt: "Lipstick and lip color products in a warm neutral palette",
    badge: "New",
    tone: "berry",
  },
  {
    id: 4,
    name: "Everyday Edit Palette",
    description: "Eight shades, endless possibilities",
    category: "Eyes",
    price: 38,
    image:
      "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=900&q=85",
    imageAlt: "Eyeshadow and makeup brushes on a vanity",
    tone: "lilac",
  },
  {
    id: 5,
    name: "Sculpt & Glow Duo",
    description: "Your light, your dimension",
    category: "Face",
    price: 29,
    image:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85",
    imageAlt: "Beauty products and brushes in a softly lit makeup scene",
    tone: "sand",
  },
  {
    id: 6,
    name: "Satin Line Lip Pencil",
    description: "Creamy color with staying power",
    category: "Lips",
    price: 16,
    image:
      "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85",
    imageAlt: "A close-up of skincare and beauty products",
    tone: "cocoa",
  },
  {
    id: 7,
    name: "Lash Day Mascara",
    description: "Lifted, defined, all-day lashes",
    category: "Eyes",
    price: 22,
    image:
      "https://images.unsplash.com/photo-1631214524020-7e18db9a8f92?auto=format&fit=crop&w=900&q=85",
    imageAlt: "Elegant cosmetics on a vanity",
    tone: "plum",
  },
  {
    id: 8,
    name: "The Soft Touch Brush",
    description: "A little ritual, made effortless",
    category: "Tools",
    price: 18,
    image:
      "https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=900&q=85",
    imageAlt: "Makeup brushes and cosmetics arranged together",
    tone: "mauve",
  },
];
