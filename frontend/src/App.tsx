import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest, assetUrl } from "./api";
import { CustomerOrders } from "./CustomerOrders";
import { DeliveryDashboard } from "./DeliveryDashboard";
import { SellerDashboard } from "./SellerDashboard";
import { AdminDashboard } from "./AdminDashboard";
import { BuyerMessageBell } from "./BuyerMessageBell";
import type { Account, MarketplaceOrder, Product, ProductVariant, ShippingAddress } from "./marketplaceTypes";

type Cart = Record<string, number>;
type CartLine = Product & { cartKey: string; variantId?: string; variantName?: string };
type Dashboard = "seller" | "delivery" | "admin" | "orders" | null;
type CustomerTab = "profile" | "orders" | "messages";
type ApiProduct = Product & { _id: string; seller: { _id: string; storeName: string } };

function emptyShippingAddress(name = ""): ShippingAddress {
  return { name, phone: "", addressLine: "", city: "", region: "", postalCode: "" };
}

function isCompleteShippingAddress(address: ShippingAddress | null): address is ShippingAddress {
  if (!address) return false;
  const value = (field: keyof ShippingAddress) => address[field].trim();
  const phone = value("phone");
  const name = value("name");
  const addressLine = value("addressLine");
  const city = value("city");
  return name.length >= 2 && name.length <= 80 && !/\d/.test(name)
    && /^09\d{9}$/.test(phone)
    && addressLine.length >= 5 && addressLine.length <= 200 && !/^\d+$/.test(addressLine)
    && city.length >= 2 && city.length <= 80 && !/^\d+$/.test(city)
    && value("region").length >= 2 && value("region").length <= 80
    && /^\d{4}$/.test(value("postalCode"));
}

const categories = [
  "All",
  "Face",
  "Lips",
  "Eyes",
  "Eyeshadow",
  "Eyeliner",
  "Mascara",
  "Lash Clusters",
  "Tools",
] as const;
const heroWords = ["skin.", "glow.", "light."];
const lipImageVariants: Record<string, string> = {
  "Rosé Tint Sweep": "lip-image-rose",
  "Velvet Bloom Color": "lip-image-berry",
  "Velvet Crush Matte Lipstick": "lip-image-plum",
  "Cherry Glaze Lip Lacquer": "lip-image-cherry",
  "Bare Blush Cream Lipstick": "lip-image-blush",
  "Dewdrop Plush Lip Tint": "lip-image-pink",
  "Mauve Muse Lip Mousse": "lip-image-mauve",
};
type CategoryFilter = (typeof categories)[number];
const eyeCategories = ["Eyes", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters"];
const standardDeliveryFee = 50;
let pendingAuthLink: { type: "verify" | "reset"; token: string } | null = null;
const emailVerificationRequests = new Map<string, Promise<{ message: string }>>();

function verifyEmailLink(token: string): Promise<{ message: string }> {
  const existingRequest = emailVerificationRequests.get(token);
  if (existingRequest) return existingRequest;

  const request = apiRequest<{ message: string }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  emailVerificationRequests.set(token, request);
  request.then(
    () => emailVerificationRequests.delete(token),
    () => emailVerificationRequests.delete(token),
  );
  return request;
}

function BagIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path
        d="M5 8.5h14l1 12H4l1-12Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M9 9V6a3 3 0 0 1 6 0v3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.5" />
      <path d="m15.5 15.5 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ArrowUpRightIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M7 17 17 7M8 7h9v9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function SparkleIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.5 14.7 9l7.8 3-7.8 3L12 22.5 9.3 15 1.5 12l7.8-3L12 1.5Z" /></svg>;
}

function RibbonCursor() {
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    type Rgb = readonly [number, number, number];
    type LiquidSwatch = {
      x: number;
      y: number;
      angle: number;
      radiusX: number;
      radiusY: number;
      createdAt: number;
      lifetime: number;
      phase: number;
      sparkle: boolean;
      sparkleSize: number;
      sparkleOffsetX: number;
      sparkleOffsetY: number;
    };

    const creamColor: Rgb = [239, 178, 193];
    const canvas = document.createElement("canvas");
    canvas.className = "makeup-fluid-canvas";
    canvas.setAttribute("aria-hidden", "true");
    const context = canvas.getContext("2d");
    if (!context) {
      console.error("The makeup cursor effect could not start because Canvas 2D is unavailable.");
      return;
    }

    const cursor = document.createElement("span");
    cursor.className = "ribbon-cursor";
    cursor.setAttribute("aria-hidden", "true");
    cursor.innerHTML = '<svg viewBox="0 0 48 48" fill="none"><path d="M21.5 22C18 27.5 13.3 33.2 8.5 39c6.7-.3 12.3-2.6 17-7.5L25 22.8 21.5 22Z" fill="currentColor"/><path d="M26.5 22c3.5 5.5 8.2 11.2 13 17-6.7-.3-12.3-2.6-17-7.5L23 22.8l3.5-.8Z" fill="currentColor"/><path d="M22.3 19.3C17.4 10.3 8.2 6.8 5 11.4c-3.1 4.5 3.1 11.2 16.7 14.3-2.7-2.2-3.5-4.1.6-6.4Z" fill="currentColor"/><path d="M25.7 19.3c4.9-9 14.1-12.5 17.3-7.9 3.1 4.5-3.1 11.2-16.7 14.3 2.7-2.2 3.5-4.1-.6-6.4Z" fill="currentColor"/><path d="M20.2 21.8c1.8-2.7 5.8-3.2 7.6 0l-.8 4.8c-1.6 1.4-4.4 1.4-6 0l-.8-4.8Z" fill="#e99caf"/><path d="M8.2 11.8c3.4-2 7.7 1.1 10.1 4.2M39.8 11.8c-3.4-2-7.7 1.1-10.1 4.2" stroke="#fff4f7" stroke-width="1.4" stroke-linecap="round" opacity=".8"/></svg>';
    document.body.append(canvas, cursor);
    const swatches: LiquidSwatch[] = [];
    const swatchLifetime = prefersReducedMotion ? 600 : 950;
    const maxSwatches = prefersReducedMotion ? 36 : 72;
    let frameId = 0;
    let lastEventAt = 0;
    let swatchCount = 0;
    let previousPointer: { x: number; y: number; at: number } | null = null;

    const resizeCanvas = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1);
      canvas.width = Math.round(window.innerWidth * pixelRatio);
      canvas.height = Math.round(window.innerHeight * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };
    resizeCanvas();

    const rgba = (color: Rgb, alpha: number) => `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;

    const drawSwatch = (swatch: LiquidSwatch, progress: number) => {
      const fade = Math.pow(1 - progress, 1.35);
      const breathe = prefersReducedMotion ? 1 : 1 + Math.sin(progress * 3 + swatch.phase) * .035;
      const radiusX = swatch.radiusX * breathe;
      const radiusY = swatch.radiusY * breathe;
      context.save();
      context.translate(swatch.x, swatch.y - progress * (prefersReducedMotion ? 0 : 3));
      context.rotate(swatch.angle + Math.sin(progress * 2 + swatch.phase) * .025);
      context.globalAlpha = fade * .78;
      context.beginPath();
      context.moveTo(-radiusX, -radiusY * .08);
      context.bezierCurveTo(-radiusX * .84, -radiusY * 1.02, -radiusX * .25, -radiusY * .72, radiusX * .2, -radiusY * .77);
      context.bezierCurveTo(radiusX * .69, -radiusY * 1.12, radiusX * 1.16, -radiusY * .4, radiusX, radiusY * .03);
      context.bezierCurveTo(radiusX * .89, radiusY * .61, radiusX * .28, radiusY * .8, -radiusX * .2, radiusY * .77);
      context.bezierCurveTo(-radiusX * .69, radiusY * 1.08, -radiusX * 1.17, radiusY * .55, -radiusX, -radiusY * .08);
      context.closePath();

      context.fillStyle = rgba(creamColor, .88);
      context.fill();

      context.globalAlpha = fade * .72;
      context.beginPath();
      context.moveTo(-radiusX * .66, -radiusY * .2);
      context.bezierCurveTo(-radiusX * .2, -radiusY * .65, radiusX * .18, -radiusY * .48, radiusX * .66, -radiusY * .57);
      context.strokeStyle = "rgba(255, 244, 249, .9)";
      context.lineWidth = Math.max(1.2, radiusY * .2);
      context.lineCap = "round";
      context.stroke();
      if (swatch.sparkle) {
        const sparkleSize = swatch.sparkleSize * (prefersReducedMotion ? 1 : .9 + Math.sin(progress * 5 + swatch.phase) * .1);
        context.save();
        context.translate(swatch.sparkleOffsetX, swatch.sparkleOffsetY);
        context.globalAlpha = fade * .95;
        const drawFourPointSparkle = (size: number) => {
          context.beginPath();
          context.moveTo(0, -size);
          context.quadraticCurveTo(size * .2, -size * .2, size, 0);
          context.quadraticCurveTo(size * .2, size * .2, 0, size);
          context.quadraticCurveTo(-size * .2, size * .2, -size, 0);
          context.quadraticCurveTo(-size * .2, -size * .2, 0, -size);
          context.fill();
        };
        context.fillStyle = "rgba(190, 91, 124, 1)";
        drawFourPointSparkle(sparkleSize);
        context.fillStyle = "rgba(255, 247, 250, 1)";
        drawFourPointSparkle(sparkleSize * .46);
        context.restore();
      }
      context.restore();
    };

    const renderFrame = (now: number) => {
      frameId = 0;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = swatches.length - 1; i >= 0; i--) {
        const swatch = swatches[i];
        const progress = (now - swatch.createdAt) / swatch.lifetime;
        if (progress >= 1) {
          swatches.splice(i, 1);
          continue;
        }
        drawSwatch(swatch, Math.max(0, progress));
      }
      if (swatches.length > 0) frameId = window.requestAnimationFrame(renderFrame);
    };

    const requestRender = () => {
      if (!frameId) frameId = window.requestAnimationFrame(renderFrame);
    };

    const addSwatch = (x: number, y: number, angle: number, speed: number, now: number) => {
      if (swatches.length >= maxSwatches) swatches.shift();
      swatches.push({
        x,
        y,
        angle: angle + (Math.random() - .5) * .12,
        radiusX: 12 + Math.min(speed * 2.7, 8) + Math.random() * 2,
        radiusY: 6 + Math.min(speed * .65, 2) + Math.random() * 1.2,
        createdAt: now,
        lifetime: swatchLifetime,
        phase: Math.random() * Math.PI * 2,
        sparkle: swatchCount++ % 2 === 0,
        sparkleSize: 5 + Math.random() * 1.5,
        sparkleOffsetX: (Math.random() - .5) * 12,
        sparkleOffsetY: (Math.random() - .5) * 8,
      });
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      cursor.classList.add("visible");
      cursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0) translate(-50%, -50%)`;
      const now = performance.now();
      if (now - lastEventAt < 16) return;
      lastEventAt = now;
      const x = event.clientX;
      const y = event.clientY;

      if (!previousPointer) {
        addSwatch(x, y, 0, 0, now);
      } else {
        const dx = x - previousPointer.x;
        const dy = y - previousPointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0) {
          const angle = Math.atan2(dy, dx);
          const speed = distance / Math.max(now - previousPointer.at, 16);
          const steps = Math.min(8, Math.max(1, Math.ceil(distance / 10)));
          for (let i = 1; i <= steps; i++) {
            const progress = i / steps;
            addSwatch(previousPointer.x + dx * progress, previousPointer.y + dy * progress, angle, speed, now);
          }
        }
      }

      previousPointer = { x, y, at: now };
      requestRender();
    };

    const onPointerOut = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.relatedTarget === null) cursor.classList.remove("visible");
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("resize", resizeCanvas, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerout", onPointerOut);
      window.removeEventListener("resize", resizeCanvas);
      if (frameId) window.cancelAnimationFrame(frameId);
      canvas.remove();
      cursor.remove();
    };
  }, []);
  return null;
}

function ProductCard({
  product,
  onAdd,
  onOpen,
}: {
  product: Product;
  onAdd: (product: Product, variant?: ProductVariant) => void;
  onOpen: (product: Product) => void;
}) {
  return (
    <article className="product-card">
      <div className={`product-image ${product.tone}`}>
        <img className={lipImageVariants[product.name] || ""} src={assetUrl(product.image)} alt={product.imageAlt} loading="lazy" />
        <button className="product-image-open" type="button" aria-label={`View ${product.name}`} onClick={() => onOpen(product)} />
        {product.badge && <span className="product-badge">{product.badge}</span>}
        {product.stock === 0 && <span className="product-badge stock-badge">Sold out</span>}
        {!product.variants?.length && <button
          className="quick-add"
          type="button"
          aria-label={product.stock === 0 ? `${product.name} is sold out` : `Add ${product.name} to bag`}
          disabled={typeof product.id !== "string" || product.stock === 0}
          onClick={() => onAdd(product)}
        >
          {typeof product.id === "string" && product.stock !== 0 ? <><span aria-hidden="true">+</span><span className="quick-add-label">Add to bag</span></> : <span className="quick-add-label">{product.stock === 0 ? "Sold out" : "Preview"}</span>}
        </button>}
      </div>
      <div className="product-info">
        <button className="product-details-button" type="button" onClick={() => onOpen(product)}>
          <p className="product-category">{product.category}</p>
          <h3>{product.name}</h3>
          <p className="product-description">{product.description}</p>
          {product.sellerName && <p className="product-seller">Sold by {product.sellerName}</p>}
        </button>
        <span className="product-price">PHP {product.price.toFixed(2)}</span>
      </div>
    </article>
  );
}

function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("All");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash_on_delivery" | "gcash">("cash_on_delivery");
  const [shippingAddress, setShippingAddress] = useState<ShippingAddress>(emptyShippingAddress());
  const [savedShippingAddress, setSavedShippingAddress] = useState<ShippingAddress | null>(null);
  const [useSavedAddress, setUseSavedAddress] = useState(false);
  const [profileAddressLoading, setProfileAddressLoading] = useState(false);
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState("");
  const [voucherNotice, setVoucherNotice] = useState("");
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailImage, setDetailImage] = useState("");
  const [detailVariantId, setDetailVariantId] = useState<string | null>(null);
  const [catalogNotice, setCatalogNotice] = useState("");
  const [currentUser, setCurrentUser] = useState<Account | null>(() => {
    try {
      const saved = window.localStorage.getItem("vellise-user");
      return saved ? JSON.parse(saved) as Account : null;
    } catch {
      return null;
    }
  });
  const [dashboard, setDashboard] = useState<Dashboard>(() =>
    currentUser?.role === "seller" ? "seller" : currentUser?.role === "delivery" ? "delivery" : currentUser?.role === "admin" ? "admin" : null,
  );
  const [customerTab, setCustomerTab] = useState<CustomerTab>("orders");
  const [newsletterJoined, setNewsletterJoined] = useState(false);
  const [newsletterNotice, setNewsletterNotice] = useState("");
  const [accountMode, setAccountMode] = useState<"login" | "signup" | "forgot" | "reset">("login");
  const [signupRole, setSignupRole] = useState<"customer" | "seller" | "delivery">("customer");
  const [signupPassword, setSignupPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [heroWordIndex, setHeroWordIndex] = useState(0);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountNotice, setAccountNotice] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("payment") === "return") setCheckoutNotice("Payment is being confirmed. Your order will show as paid after PayMongo verifies it.");
    if (params.get("payment") === "cancel") setCheckoutNotice("Checkout was cancelled. You can try paying again from your bag.");
    if (params.has("payment")) {
      params.delete("payment");
      params.delete("order");
      const query = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    }
  }, []);
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const verificationToken = params.get("verifyEmail") || (pendingAuthLink?.type === "verify" ? pendingAuthLink.token : null);
    const passwordToken = params.get("resetPassword") || (pendingAuthLink?.type === "reset" ? pendingAuthLink.token : null);
    if (!verificationToken && !passwordToken) return () => { active = false; };

    pendingAuthLink = verificationToken
      ? { type: "verify", token: verificationToken }
      : { type: "reset", token: passwordToken! };
    params.delete("verifyEmail");
    params.delete("resetPassword");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    setAccountOpen(true);
    setAccountNotice("");

    if (verificationToken) {
      setAccountMode("login");
      setAccountBusy(true);
      setAccountNotice("Verifying your email...");
      verifyEmailLink(verificationToken)
        .then((result) => {
          if (active) setAccountNotice(result.message);
        })
        .catch((error: unknown) => {
          if (active) setAccountNotice(error instanceof Error ? error.message : "Could not verify your email.");
        })
        .finally(() => {
          if (active) setAccountBusy(false);
        });
    } else if (passwordToken) {
      setResetToken(passwordToken);
      setAccountMode("reset");
      setAccountNotice("Choose a new password for your account.");
    }

    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!detailProduct) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDetailProduct(null);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [detailProduct]);
  const passwordStrength = [
    signupPassword.length >= 10,
    /[a-z]/.test(signupPassword),
    /[A-Z]/.test(signupPassword),
    /\d/.test(signupPassword),
  ].filter(Boolean).length;

  useEffect(() => {
    let active = true;
    if (currentUser?.role !== "customer") {
      setShippingAddress(emptyShippingAddress());
      setSavedShippingAddress(null);
      setUseSavedAddress(false);
      setProfileAddressLoading(false);
      return () => { active = false; };
    }

    setShippingAddress(emptyShippingAddress(currentUser.name));
    setSavedShippingAddress(null);
    setUseSavedAddress(false);
    setProfileAddressLoading(true);
    apiRequest<{ shippingAddress: ShippingAddress | null }>("/profile")
      .then((profile) => {
        if (active) {
          setSavedShippingAddress(profile.shippingAddress);
          if (profile.shippingAddress) {
            setShippingAddress(profile.shippingAddress);
            setUseSavedAddress(isCompleteShippingAddress(profile.shippingAddress));
          }
          setProfileAddressLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setProfileAddressLoading(false);
          setCheckoutNotice(error instanceof Error ? error.message : "Could not load your saved shipping address.");
        }
      });
    return () => { active = false; };
  }, [currentUser?.id, currentUser?.name, currentUser?.role]);

  useEffect(() => {
    let active = true;
    const refreshCatalog = () => {
      apiRequest<ApiProduct[]>("/products", { cache: "no-store" })
        .then((result) => {
          if (!active) return;
          const mappedProducts = result.map((product) => ({
            ...product,
            id: product._id,
            sellerId: product.seller?._id ?? product.sellerId,
            sellerName: product.seller?.storeName ?? product.sellerName,
          }));
          const uniqueProducts = new Map<string, Product>();
          mappedProducts.forEach((product) => {
            const visualKey = `${product.name.trim().toLowerCase()}|${product.image}`;
            if (!uniqueProducts.has(visualKey)) uniqueProducts.set(visualKey, product);
          });
          setStoreProducts([...uniqueProducts.values()]);
          setCatalogNotice("");
        })
        .catch((error: unknown) => {
          if (active) setCatalogNotice(error instanceof Error ? error.message : "The product catalog could not be loaded.");
        });
    };
    refreshCatalog();
    window.addEventListener("focus", refreshCatalog);
    const timer = window.setInterval(refreshCatalog, 30000);
    return () => {
      active = false;
      window.removeEventListener("focus", refreshCatalog);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setHeroWordIndex((index) => (index + 1) % heroWords.length);
    }, 3000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileMenuOpen]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.toLowerCase();
    return storeProducts.filter((product) => {
      const matchesCategory =
        activeCategory === "All" ||
        (activeCategory === "Eyes" && eyeCategories.includes(product.category)) ||
        product.category === activeCategory;
      const matchesSearch =
        !query ||
        `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery, storeProducts]);

  const cartItems: CartLine[] = storeProducts.flatMap((product) => {
    if (product.variants?.length) {
      return product.variants.flatMap((variant) => {
        const cartKey = `${String(product.id)}:${variant._id}`;
        return cart[cartKey] ? [{ ...product, id: String(product.id), image: variant.image, stock: variant.stock, cartKey, variantId: variant._id, variantName: variant.name }] : [];
      });
    }
    const cartKey = String(product.id);
    return cart[cartKey] ? [{ ...product, id: String(product.id), cartKey }] : [];
  });
  const itemCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const hasCompleteSavedAddress = isCompleteShippingAddress(savedShippingAddress);
  const subtotal = cartItems.reduce(
    (total, product) => total + product.price * cart[product.cartKey],
    0,
  );
  const voucherDiscount = appliedVoucher ? Number((subtotal * 0.1).toFixed(2)) : 0;
  const orderTotal = Number((subtotal - voucherDiscount + standardDeliveryFee).toFixed(2));

  function addToCart(product: Product, variant?: ProductVariant) {
    if (typeof product.id !== "string" || !product.sellerId) return;
    if (product.variants?.length && !variant) return;
    const cartKey = variant ? `${product.id}:${variant._id}` : String(product.id);
    const currentSellerId = cartItems[0]?.sellerId;
    if (currentSellerId && currentSellerId !== product.sellerId) {
      setCheckoutNotice("Please place separate orders for products from different sellers.");
      setCartOpen(true);
      return;
    }
    const productQuantity = cart[cartKey] ?? 0;
    const availableStock = variant?.stock ?? product.stock;
    if (availableStock !== undefined && productQuantity >= availableStock) {
      setCheckoutNotice("There is not enough stock to add another one.");
      setCartOpen(true);
      return;
    }
    setCheckoutNotice("");
    setCart((current) => ({ ...current, [cartKey]: (current[cartKey] ?? 0) + 1 }));
    setCartOpen(true);
  }

  function openProduct(product: Product) {
    setDetailProduct(product);
    setDetailImage(product.image);
    setDetailVariantId(null);
  }

  const selectedDetailVariant = detailProduct?.variants?.find((variant) => variant._id === detailVariantId) ?? null;
  const detailImages = detailProduct
    ? [...new Set([detailProduct.image, ...(detailProduct.images ?? []), ...(detailProduct.variants ?? []).map((variant) => variant.image)])]
    : [];

  function updateQuantity(productId: string, amount: number) {
    setCart((current) => {
      const nextQuantity = (current[productId] ?? 0) + amount;
      if (nextQuantity <= 0) {
        const next = { ...current };
        delete next[productId];
        return next;
      }
      return { ...current, [productId]: nextQuantity };
    });
  }

  async function placeOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentUser || currentUser.role !== "customer") {
      setCheckoutNotice("Sign in with a customer account to place an order.");
      return;
    }
    setCheckoutBusy(true);
    setCheckoutNotice("");
    try {
      const result = await apiRequest<MarketplaceOrder | { order: MarketplaceOrder; checkoutUrl: string }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          items: cartItems.map((product) => ({
            productId: String(product.id),
            quantity: cart[product.cartKey],
            ...(product.variantId ? { variantId: product.variantId } : {}),
          })),
          voucherCode: appliedVoucher,
          paymentMethod,
          deliveryAddress: shippingAddress,
        }),
      });
      if (paymentMethod !== "cash_on_delivery" && "checkoutUrl" in result) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      setCart({});
      setVoucherInput("");
      setAppliedVoucher("");
      setVoucherNotice("");
      setCartOpen(false);
      setCheckoutOpen(false);
      setCustomerTab("orders");
      setDashboard("orders");
    } catch (error) {
      setCheckoutNotice(error instanceof Error ? error.message : "The order could not be placed.");
    } finally {
      setCheckoutBusy(false);
    }
  }

  function applyVoucher() {
    if (voucherInput.trim().toUpperCase() !== "HELLOVELLise".toUpperCase()) {
      setAppliedVoucher("");
      setVoucherNotice(voucherInput.trim() ? "That voucher code is not valid." : "Enter a voucher code.");
      return;
    }
    setAppliedVoucher("HELLOVELLise");
    setVoucherNotice("HELLOVELLise applied: 10% off your first successful order's item subtotal.");
  }

  async function continueToDeliveryDetails() {
    if (!currentUser) {
      setAccountMode("login");
      setAccountNotice("Sign in with a customer account to place an order.");
      setAccountOpen(true);
      setCartOpen(false);
      return;
    }
    if (currentUser.role !== "customer") {
      setCheckoutNotice("Only customer accounts can place orders.");
      return;
    }
    setCheckoutNotice("");
    setProfileAddressLoading(true);
    try {
      const profile = await apiRequest<{ shippingAddress: ShippingAddress | null }>("/profile");
      const savedAddress = profile.shippingAddress;
      setSavedShippingAddress(savedAddress);
      if (savedAddress) setShippingAddress(savedAddress);
      setUseSavedAddress(isCompleteShippingAddress(savedAddress));
    } catch (error) {
      setCheckoutNotice(error instanceof Error ? error.message : "Could not refresh your profile shipping address.");
    } finally {
      setProfileAddressLoading(false);
    }
    setCheckoutOpen(true);
  }

  function signOut() {
    window.localStorage.removeItem("vellise-token");
    window.localStorage.removeItem("vellise-user");
    setCurrentUser(null);
    setDashboard(null);
    setShippingAddress(emptyShippingAddress());
    setProfileMenuOpen(false);
    setProfileOpen(false);
    setCart({});
  }

  if (dashboard === "seller" && currentUser?.role === "seller") {
    return (
      <>
        <RibbonCursor />
        <SellerDashboard user={currentUser} onSignOut={signOut} />
      </>
    );
  }
  if (dashboard === "delivery" && currentUser?.role === "delivery") {
    return (
      <>
        <RibbonCursor />
        <DeliveryDashboard user={currentUser} onSignOut={signOut} />
      </>
    );
  }
  if (dashboard === "admin" && currentUser?.role === "admin") {
    return (
      <>
        <RibbonCursor />
        <AdminDashboard user={currentUser} onSignOut={signOut} />
      </>
    );
  }
  if (dashboard === "orders" && currentUser?.role === "customer") {
    return (
      <>
        <RibbonCursor />
        <CustomerOrders
          user={currentUser}
          initialTab={customerTab}
          onExit={() => setDashboard(null)}
          onShippingAddressSaved={(address) => {
            setShippingAddress(address);
            setSavedShippingAddress(address);
            setUseSavedAddress(isCompleteShippingAddress(address));
            setProfileAddressLoading(false);
          }}
        />
      </>
    );
  }

  return (
    <>
      <RibbonCursor />
      <div className="announcement">
        A little something for your first order — enjoy 10% off with <strong>HELLOVELLise</strong>
      </div>
      <header className="site-header">
        <a className="wordmark" href="#home" aria-label="Vellise home">
          vellise<span>.</span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#shop">Shop all</a>
          <a href="#shop" onClick={() => setActiveCategory("Face")}>Face</a>
          <a href="#shop" onClick={() => setActiveCategory("Lips")}>Lips</a>
          {currentUser?.role === "customer" && (
            <button type="button" onClick={() => {
              setCustomerTab("orders");
              setDashboard("orders");
            }}>My orders</button>
          )}
        </nav>
        <div className="header-actions">
          {currentUser?.role === "delivery" && (
            <button className="account-button" type="button" onClick={() => setDashboard("delivery")}>Deliveries</button>
          )}
          <form
            className="search-control"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              setSearchQuery(searchInput.trim());
              document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <button className="search-submit" type="submit" aria-label="Search products">
              <SearchIcon />
            </button>
            <input
              type="search"
              placeholder="Search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </form>
          {!currentUser ? (
            <button
              className="bag-button"
              type="button"
              onClick={() => {
                setAccountMode("signup");
                setAccountNotice("");
                setAccountOpen(true);
              }}
            >
              Get started
            </button>
          ) : currentUser.role !== "seller" && (
            <button
              className="bag-button"
              type="button"
              aria-label={`Open shopping bag, ${itemCount} items`}
              onClick={() => setCartOpen(true)}
            >
              <BagIcon />
              <span>Bag</span>
              <span className="bag-count">{itemCount}</span>
            </button>
          )}
          {currentUser?.role === "customer" && <BuyerMessageBell user={currentUser} onClick={() => {
            setCustomerTab("messages");
            setDashboard("orders");
          }} />}
          {currentUser && (
            <div className="profile-menu" ref={profileMenuRef}>
              <button
                className="profile-menu-trigger"
                type="button"
                aria-label="Open profile menu"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((open) => !open)}
              >
                <span className="profile-avatar"><AccountIcon /></span>
              </button>
              {profileMenuOpen && (
                <div className="profile-menu-dropdown" role="menu">
                  <button type="button" role="menuitem" onClick={() => {
                    setProfileMenuOpen(false);
                    if (currentUser.role === "customer") {
                      setCustomerTab("profile");
                      setDashboard("orders");
                    } else {
                      setProfileOpen(true);
                    }
                  }}>My Profile</button>
                  <button type="button" role="menuitem" onClick={signOut}>Sign out</button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="eyebrow"><span /> Beauty, in your own light</p>
            <h1>
              Feel good<br />in your <em>own <span className="hero-rotating-word" key={heroWordIndex}>{heroWords[heroWordIndex]}</span></em>
            </h1>
            <p className="hero-description">
              Thoughtful beauty essentials made to meet you where you are — and celebrate every
              shade of you.
            </p>
            <a className="button button-dark" href="#shop">
              Find your favorites <ArrowUpRightIcon />
            </a>
            <div className="hero-note">
              <span className="sparkle"><SparkleIcon /></span>
              <span>Made for real life.<br /><strong>And all the moments in it.</strong></span>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="visual-stage">
              <div className="visual-card visual-card-large">
                <img
                  src={assetUrl("/images/bg.jpg")}
                  alt=""
                />
              </div>
              <div className="visual-card visual-card-small">
                <img src={assetUrl("/images/bg.jpg")} alt="" />
                <div className="small-card-copy">
                  <span>Glow</span>
                  <strong>Soft pink</strong>
                </div>
              </div>
            </div>
            <div className="visual-chip">Hydrating finish</div>
          </div>
        </section>

        <section className="values-strip" aria-label="Our values">
          <span>Beauty for every body</span><i><SparkleIcon /></i>
          <span>Kind to your skin</span><i><SparkleIcon /></i>
          <span>Made to feel like you</span><i><SparkleIcon /></i>
          <span>Beauty for every body</span>
        </section>

        <section className="shop-section" id="shop">
          <div className="section-heading">
            <div>
              <p className="eyebrow"><span /> The good stuff</p>
              <h2>Your everyday,<br /><em>made lovely.</em></h2>
            </div>
            <p className="section-intro">
              Easy-to-love essentials for the version of you that feels most like you.
            </p>
          </div>
          <div className="shop-toolbar">
            <div className="category-tabs" role="group" aria-label="Filter products by category">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={category === activeCategory ? "category-tab active" : "category-tab"}
                  aria-pressed={category === activeCategory}
                  onClick={(event) => {
                    setActiveCategory(category);
                    const tabs = event.currentTarget.parentElement;
                    if (tabs instanceof HTMLElement) {
                      const tabBounds = event.currentTarget.getBoundingClientRect();
                      const tabsBounds = tabs.getBoundingClientRect();
                      tabs.scrollTo({
                        left: tabs.scrollLeft + tabBounds.left - tabsBounds.left - (tabs.clientWidth - tabBounds.width) / 2,
                        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                      });
                    }
                  }}
                >
                  {category}
                </button>
              ))}
            </div>
            <span className="result-count" aria-live="polite" aria-atomic="true">
              {filteredProducts.length} little favorites
            </span>
          </div>
          {catalogNotice && <p className="portal-notice" role="status">{catalogNotice}</p>}
          {filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} onAdd={addToCart} onOpen={openProduct} />
              ))}
            </div>
          ) : (
            <div className="empty-results">
              <SparkleIcon />
              <p>{catalogNotice ? "The shop is temporarily unavailable." : storeProducts.length === 0 ? "No products are listed yet. Sellers can add products from Seller studio." : "No little favorites found. Try another search."}</p>
              <button type="button" onClick={() => { setSearchInput(""); setSearchQuery(""); setActiveCategory("All"); }}>
                Clear filters
              </button>
            </div>
          )}
        </section>

        <section className="newsletter">
          <span className="newsletter-flower"><SparkleIcon /></span>
          <p className="eyebrow">A note from us</p>
          <h2>Good things, <em>in your inbox.</em></h2>
          <p>Fresh favorites, little rituals, and 10% off your first order.</p>
          <form onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const email = new FormData(form).get("email");
            if (typeof email !== "string") return;
            setNewsletterNotice("");
            try {
              const result = await apiRequest<{ message: string }>("/newsletter", {
                method: "POST",
                body: JSON.stringify({ email }),
              });
              setNewsletterJoined(true);
              setNewsletterNotice(result.message);
            } catch (error) {
              setNewsletterNotice(error instanceof Error ? error.message : "Subscription failed. Please try again.");
            }
          }}>
            <label className="visually-hidden" htmlFor="newsletter-email">Your email address</label>
            <input id="newsletter-email" name="email" type="email" placeholder="Your email address" required disabled={newsletterJoined} />
            <button type="submit" aria-label="Subscribe to the newsletter" disabled={newsletterJoined}>
              {newsletterJoined ? "You're on the list" : "Join us"} {!newsletterJoined && <ArrowUpRightIcon />}
            </button>
          </form>
          <small role="status">{newsletterNotice || "By subscribing, you agree to receive lovely things from Vellise."}</small>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark" href="#home">vellise<span>.</span></a>
        <p>Beauty in every shade. © {new Date().getFullYear()} Vellise.</p>
        <a href="#home">Back to the top ↑</a>
      </footer>

      {cartOpen && (
        <div className="drawer-layer" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCartOpen(false);
        }}>
          <aside className={`cart-drawer${checkoutOpen ? " checkout-active" : ""}`} role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="drawer-header">
              <div>
                <p className="eyebrow">Your little lineup</p>
                <h2 id="cart-title">Your bag <span>({itemCount})</span></h2>
              </div>
              <button className="close-button" type="button" aria-label="Close bag" onClick={() => setCartOpen(false)}>×</button>
            </div>
            {cartItems.length > 0 ? (
              <>
                <div className="cart-list">
                  {cartItems.map((product) => (
                    <div className="cart-item" key={product.cartKey}>
                      <img src={assetUrl(product.image)} alt="" />
                      <div className="cart-item-details">
                        <h3>{product.name}{product.variantName ? <small className="cart-variant-name">{product.variantName}</small> : null}</h3>
                        <span>PHP {product.price.toFixed(2)}</span>
                        <div className="quantity-control" aria-label={`Quantity of ${product.name}`}>
                          <button type="button" aria-label="Remove one" onClick={() => updateQuantity(product.cartKey, -1)}>−</button>
                          <span>{cart[product.cartKey]}</span>
                          <button
                            type="button"
                            aria-label="Add one"
                            disabled={product.stock !== undefined && cart[product.cartKey] >= product.stock}
                            onClick={() => addToCart(product, product.variantId ? product.variants?.find((variant) => variant._id === product.variantId) : undefined)}
                          >+</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="cart-summary">
                  <div><span>Subtotal</span><strong>PHP {subtotal.toFixed(2)}</strong></div>
                  {voucherDiscount > 0 && <div><span>Voucher · HELLOVELLise</span><strong>−PHP {voucherDiscount.toFixed(2)}</strong></div>}
                  <div><span>Standard delivery</span><strong>PHP {standardDeliveryFee.toFixed(2)}</strong></div>
                  <div><span>Order total</span><strong>PHP {orderTotal.toFixed(2)}</strong></div>
                  {!checkoutOpen && currentUser?.role === "customer" && <button
                    className={`bag-saved-address${hasCompleteSavedAddress && useSavedAddress ? " selected" : ""}`}
                    type="button"
                    aria-pressed={hasCompleteSavedAddress ? useSavedAddress : undefined}
                    disabled={profileAddressLoading}
                    onClick={() => {
                      if (hasCompleteSavedAddress) {
                        setShippingAddress(savedShippingAddress);
                        setUseSavedAddress(true);
                        return;
                      }
                      setCustomerTab("profile");
                      setDashboard("orders");
                      setCartOpen(false);
                    }}
                  >
                    <span className="bag-saved-address-check" aria-hidden="true">{hasCompleteSavedAddress && useSavedAddress ? "✓" : ""}</span>
                    <span>
                      <strong>Use my profile shipping address</strong>
                      <small>{profileAddressLoading
                        ? "Loading your saved address…"
                        : hasCompleteSavedAddress
                          ? `${savedShippingAddress.addressLine}, ${savedShippingAddress.city}, ${savedShippingAddress.region} ${savedShippingAddress.postalCode}`
                          : "Add a complete shipping address in your profile to use it here."}</small>
                    </span>
                  </button>}
                  {!checkoutOpen ? <button className="button button-dark checkout-button" type="button" onClick={() => void continueToDeliveryDetails()}>
                    Continue to delivery details <ArrowUpRightIcon />
                  </button>
                  : (
                    <form className="checkout-form" onSubmit={placeOrder}>
                      <h3>Your delivery address</h3>
                      {hasCompleteSavedAddress && <fieldset className="checkout-choice-group">
                        <legend>Delivery address</legend>
                        <div className="address-choice-options">
                          <label className={`checkout-choice address-choice${useSavedAddress ? " selected" : ""}`}>
                            <input type="radio" name="addressChoice" checked={useSavedAddress} onChange={() => { setShippingAddress(savedShippingAddress); setUseSavedAddress(true); }} />
                            <span className="checkout-choice-icon" aria-hidden="true">▣</span>
                            <span className="checkout-choice-copy"><strong>Use my saved address</strong><small>{savedShippingAddress.name} · {savedShippingAddress.phone}<br />{savedShippingAddress.addressLine}, {savedShippingAddress.city}, {savedShippingAddress.region} {savedShippingAddress.postalCode}</small></span>
                            <span className="checkout-choice-check" aria-hidden="true">✓</span>
                          </label>
                          <label className={`checkout-choice address-choice${!useSavedAddress ? " selected" : ""}`}>
                            <input type="radio" name="addressChoice" checked={!useSavedAddress} onChange={() => setUseSavedAddress(false)} />
                            <span className="checkout-choice-icon" aria-hidden="true">+</span>
                            <span className="checkout-choice-copy"><strong>Use another address</strong><small>Enter a different delivery location for this order</small></span>
                            <span className="checkout-choice-check" aria-hidden="true">✓</span>
                          </label>
                        </div>
                      </fieldset>}
                      <div className="voucher-field">
                        <label htmlFor="checkout-voucher">Voucher code</label>
                        <div>
                          <input
                            id="checkout-voucher"
                            value={voucherInput}
                            maxLength={40}
                            onChange={(event) => {
                              setVoucherInput(event.target.value);
                              setAppliedVoucher("");
                              setVoucherNotice("");
                            }}
                            placeholder="Enter HELLOVELLise"
                            autoComplete="off"
                          />
                          <button className="portal-secondary" type="button" onClick={applyVoucher}>Apply</button>
                        </div>
                        {voucherNotice && <small role="status">{voucherNotice}</small>}
                      </div>
                      {(!hasCompleteSavedAddress || !useSavedAddress) && <>
                      <label>Recipient name<input name="name" value={shippingAddress.name} onChange={(event) => setShippingAddress((address) => ({ ...address, name: event.target.value }))} minLength={2} maxLength={80} pattern="[^0-9]*" title="Recipient name must not contain numbers" required /></label>
                      <label>Phone number<input name="phone" type="tel" inputMode="numeric" value={shippingAddress.phone} onChange={(event) => setShippingAddress((address) => ({ ...address, phone: event.target.value }))} minLength={11} maxLength={11} pattern="09[0-9]{9}" title="Enter an 11-digit mobile number starting with 09" required /></label>
                      <label>Street address<input name="addressLine" value={shippingAddress.addressLine} onChange={(event) => setShippingAddress((address) => ({ ...address, addressLine: event.target.value }))} minLength={5} maxLength={200} pattern=".*[^0-9].*" title="Street address cannot contain only numbers" required /></label>
                      <div className="portal-form-row">
                        <label>City<input name="city" value={shippingAddress.city} onChange={(event) => setShippingAddress((address) => ({ ...address, city: event.target.value }))} minLength={2} maxLength={80} pattern=".*[^0-9].*" title="City cannot contain only numbers" required /></label>
                        <label>Region<input name="region" value={shippingAddress.region} onChange={(event) => setShippingAddress((address) => ({ ...address, region: event.target.value }))} minLength={2} maxLength={80} required /></label>
                      </div>
                      <label>Postal code<input name="postalCode" inputMode="numeric" value={shippingAddress.postalCode} onChange={(event) => setShippingAddress((address) => ({ ...address, postalCode: event.target.value }))} minLength={4} maxLength={4} pattern="[0-9]{4}" title="Enter a 4-digit postal code" required /></label>
                      </>}
                      <fieldset className="checkout-choice-group">
                        <legend>Payment method</legend>
                        <div className="payment-method-options">
                          <label className={`checkout-choice${paymentMethod === "cash_on_delivery" ? " selected" : ""}`}>
                            <input type="radio" name="paymentMethod" value="cash_on_delivery" checked={paymentMethod === "cash_on_delivery"} onChange={() => setPaymentMethod("cash_on_delivery")} />
                            <span className="checkout-choice-icon" aria-hidden="true">COD</span>
                            <span className="checkout-choice-copy"><strong>Cash on delivery</strong><small>Pay the rider when your order arrives</small></span>
                            <span className="checkout-choice-check" aria-hidden="true">✓</span>
                          </label>
                          <label className={`checkout-choice${paymentMethod === "gcash" ? " selected" : ""}`}>
                            <input type="radio" name="paymentMethod" value="gcash" checked={paymentMethod === "gcash"} onChange={() => setPaymentMethod("gcash")} />
                            <span className="checkout-choice-icon gcash-choice-icon" aria-hidden="true">G</span>
                            <span className="checkout-choice-copy"><strong>GCash</strong><small>Pay securely with GCash</small></span>
                            <span className="checkout-choice-check" aria-hidden="true">✓</span>
                          </label>
                        </div>
                      </fieldset>
                      {paymentMethod === "gcash" && <p className="payment-help">GCash payments are handled securely on PayMongo. Configure PayMongo and use test credentials first.</p>}
                      {checkoutNotice && <p className="portal-notice" role="alert">{checkoutNotice}</p>}
                      <button className="button button-dark checkout-button" type="submit" disabled={checkoutBusy || cartItems.length === 0}>
                        {checkoutBusy ? "Starting checkout..." : paymentMethod === "cash_on_delivery" ? "Place COD order" : "Continue to secure payment"} {!checkoutBusy && <ArrowUpRightIcon />}
                      </button>
                      <button className="portal-secondary" type="button" onClick={() => setCheckoutOpen(false)}>Back to bag</button>
                    </form>
                  )}
                  {!checkoutOpen && checkoutNotice && <p className="portal-notice" role="alert">{checkoutNotice}</p>}
                </div>
              </>
            ) : (
              <div className="empty-cart">
                <SparkleIcon />
                <h3>Your bag is taking a little break.</h3>
                <p>Find something lovely to bring home.</p>
                <button className="button button-dark" type="button" onClick={() => setCartOpen(false)}>Explore the good stuff</button>
              </div>
            )}
          </aside>
        </div>
      )}

      {detailProduct && (
        <div className="product-detail-layer" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDetailProduct(null);
        }}>
          <section className="product-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
            <button className="close-button product-detail-close" type="button" aria-label="Close product details" onClick={() => setDetailProduct(null)}>×</button>
            <div className="product-detail-gallery">
              <div className={`product-detail-photo ${detailProduct.tone}`}><img src={assetUrl(detailImage || detailProduct.image)} alt={detailProduct.imageAlt} /></div>
              {detailImages.length > 1 && <div className="product-detail-thumbnails" aria-label="More product images">{detailImages.map((image, index) => <button type="button" key={`${image}-${index}`} aria-label={`View product image ${index + 1}`} aria-pressed={detailImage === image} onClick={() => setDetailImage(image)}><img src={assetUrl(image)} alt="" /></button>)}</div>}
            </div>
            <div className="product-detail-copy">
              <p className="eyebrow">{detailProduct.category}{detailProduct.sellerName ? ` · Sold by ${detailProduct.sellerName}` : ""}</p>
              <h2 id="product-detail-title">{detailProduct.name}</h2>
              <strong className="product-detail-price">PHP {detailProduct.price.toFixed(2)}</strong>
              <p>{detailProduct.description}</p>
              {detailProduct.variants?.length ? (
                <div className="product-detail-shades"><span>Choose a shade</span><div>{detailProduct.variants.map((variant) => <button className={detailVariantId === variant._id ? "selected" : ""} type="button" key={variant._id} aria-pressed={detailVariantId === variant._id} disabled={variant.stock <= 0} onClick={() => { setDetailVariantId(variant._id); setDetailImage(variant.image); }}><img src={assetUrl(variant.image)} alt="" /><span>{variant.name}</span><small>{variant.stock > 0 ? `${variant.stock} in stock` : "Sold out"}</small></button>)}</div></div>
              ) : (
                null
              )}
              <button className="button button-dark product-detail-add" type="button" disabled={typeof detailProduct.id !== "string" || detailProduct.stock === 0 || Boolean(detailProduct.variants?.length && !selectedDetailVariant)} onClick={() => {
                if (!detailProduct.variants?.length || selectedDetailVariant) {
                  addToCart(detailProduct, selectedDetailVariant ?? undefined);
                  setDetailProduct(null);
                }
              }}>{detailProduct.stock === 0 || (detailProduct.variants?.length && detailProduct.variants.every((variant) => variant.stock <= 0)) ? "Sold out" : detailProduct.variants?.length && !selectedDetailVariant ? "Choose a shade to continue" : "Add to bag"}</button>
              <div className="product-detail-categories">
                <span>Explore other categories</span>
                <div>{categories.filter((category) => category !== "All" && category !== detailProduct.category).map((category) => <button type="button" key={category} onClick={() => {
                  setActiveCategory(category);
                  setSearchInput("");
                  setSearchQuery("");
                  setDetailProduct(null);
                  window.setTimeout(() => document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" }), 0);
                }}>{category}</button>)}</div>
              </div>
            </div>
          </section>
        </div>
      )}

      {accountOpen && (
        <div className="account-layer" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAccountOpen(false);
        }}>
          <section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
            <button
              className="close-button account-close"
              type="button"
              aria-label="Close account dialog"
              onClick={() => setAccountOpen(false)}
            >
              ×
            </button>
            <p className="eyebrow"><span /> Your Vellise account</p>
            <h2 id="account-title">
              {accountMode === "login"
                ? "Welcome back."
                : accountMode === "signup"
                  ? "Join the good stuff."
                  : accountMode === "reset"
                    ? "Choose a new password."
                    : "A fresh start."}
            </h2>
            <p className="account-intro">
              {accountMode === "login"
                ? "Log in to pick up where your beauty ritual left off."
                : accountMode === "signup"
                  ? "Create an account for a little more lovely in your day."
                  : accountMode === "reset"
                    ? "Choose a new password to secure your account."
                    : "Enter the email address linked to your account and we’ll send reset instructions if it matches."}
            </p>
            {accountMode !== "forgot" && <div className="account-tabs" aria-label="Choose account action">
              <button
                type="button"
                disabled={accountBusy}
                className={accountMode === "login" ? "active" : ""}
                aria-pressed={accountMode === "login"}
                onClick={() => { setAccountMode("login"); setAccountNotice(""); setPendingVerificationEmail(""); }}
              >
                Log in
              </button>
              <button
                type="button"
                disabled={accountBusy}
                className={accountMode === "signup" ? "active" : ""}
                aria-pressed={accountMode === "signup"}
                onClick={() => { setAccountMode("signup"); setAccountNotice(""); setPendingVerificationEmail(""); }}
              >
                Sign up
              </button>
            </div>}
            <form className="account-form" aria-busy={accountBusy} onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const formData = new FormData(form);
              setAccountBusy(true);
              setAccountNotice("");
              try {
                if (accountMode === "forgot") {
                  const result = await apiRequest<{ message: string }>("/auth/forgot-password", {
                    method: "POST",
                    body: JSON.stringify({ email: formData.get("email") }),
                  });
                  setAccountNotice(result.message);
                  return;
                }

                if (accountMode === "reset") {
                  const password = String(formData.get("password") || "");
                  if (password !== formData.get("confirmPassword")) {
                    setAccountNotice("Your passwords do not match.");
                    return;
                  }
                  const result = await apiRequest<{ message: string }>("/auth/reset-password", {
                    method: "POST",
                    body: JSON.stringify({ token: resetToken, password }),
                  });
                  form.reset();
                  setResetToken("");
                  setAccountMode("login");
                  setAccountNotice(result.message);
                  return;
                }

                const selectedRole = String(formData.get("role") || "customer");
                const needsDocument = accountMode === "signup" && ["seller", "delivery"].includes(selectedRole);
                const result = await apiRequest<{ token?: string; user?: Account; emailVerificationRequired?: boolean; message?: string }>(`/auth/${accountMode === "login" ? "login" : "register"}`, {
                  method: "POST",
                  body: needsDocument ? formData : JSON.stringify(Object.fromEntries(formData.entries())),
                });
                if (result.emailVerificationRequired) {
                  const email = String(formData.get("email") || "");
                  form.reset();
                  setSignupPassword("");
                  setSignupRole("customer");
                  setPendingVerificationEmail(email);
                  setAccountMode("login");
                  setAccountNotice(result.message || "Check your email for a verification link before logging in.");
                  return;
                }
                if (!result.token || !result.user) throw new Error("The server did not return a valid account session.");
                window.localStorage.setItem("vellise-token", result.token);
                window.localStorage.setItem("vellise-user", JSON.stringify(result.user));
                setCurrentUser(result.user);
                form.reset();
                setSignupPassword("");
                setSignupRole("customer");
                setPendingVerificationEmail("");
                setAccountMode("login");
                setAccountOpen(false);
                setAccountNotice("");
                if (["seller", "delivery", "admin"].includes(result.user.role)) {
                  setDashboard(result.user.role === "seller" ? "seller" : result.user.role === "delivery" ? "delivery" : "admin");
                } else {
                  setCustomerTab("orders");
                }
              } catch (error) {
                const message = error instanceof Error ? error.message : "Account access failed. Please try again.";
                if (accountMode === "login" && message.includes("Verify your email address")) {
                  setPendingVerificationEmail(String(formData.get("email") || ""));
                }
                setAccountNotice(message);
              } finally {
                setAccountBusy(false);
              }
            }}>
              {accountMode === "signup" && (
                <>
                  <label>Your name<input type="text" name="name" autoComplete="name" minLength={2} maxLength={80} placeholder="Your name" required /></label>
                  <label>Account type<select name="role" value={signupRole} onChange={(event) => setSignupRole(event.target.value as typeof signupRole)}>
                    <option value="customer">Buyer</option>
                    <option value="seller">Seller</option>
                    <option value="delivery">Delivery rider</option>
                  </select></label>
                  {signupRole === "seller" && <label>Store name<input type="text" name="storeName" minLength={2} maxLength={100} placeholder="Your store name" required /></label>}
                  {signupRole === "delivery" && <label>Rider phone number<input type="tel" name="phone" autoComplete="tel" maxLength={20} pattern="\\+?[0-9][0-9\\s()\\-]{6,19}" placeholder="+63 917 123 4567" title="Enter a valid phone number" required /></label>}
                  {(signupRole === "seller" || signupRole === "delivery") && <>
                    <label>Identity / business document<input type="file" name="verificationDocument" accept="image/jpeg,image/png,application/pdf" required /></label>
                    <p className="verification-privacy-note">Your JPG, PNG, or PDF (up to 10 MB) is stored privately for admin review. Approval is required before selling or accepting deliveries. We do not collect biometric data.</p>
                  </>}
                </>
              )}
              {accountMode !== "reset" && <label>
                Email address
                <input type="email" name="email" autoComplete="email" placeholder="you@example.com" required />
              </label>}
              {(accountMode === "login" || accountMode === "signup" || accountMode === "reset") && <label>
                Password
                <input
                  key={accountMode}
                  type="password"
                  name="password"
                  autoComplete={accountMode === "login" ? "current-password" : "new-password"}
                  placeholder="10+ chars, upper/lowercase and number"
                  minLength={10}
                  maxLength={72}
                  pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{10,72}"
                  value={accountMode === "signup" ? signupPassword : undefined}
                  onChange={accountMode === "signup" ? (event) => setSignupPassword(event.target.value) : undefined}
                  required
                />
              </label>}
              {accountMode === "reset" && <label>
                Confirm new password
                <input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={72}
                  required
                />
              </label>}
              {accountMode === "login" && (
                <button
                  className="text-button forgot-password"
                  type="button"
                  disabled={accountBusy}
                  onClick={() => { setAccountMode("forgot"); setAccountNotice(""); setPendingVerificationEmail(""); }}
                >
                  Forgot password?
                </button>
              )}
              {accountMode === "signup" && (
                <div className="password-strength">
                  <div
                    className={`password-strength-track${passwordStrength === 4 ? " complete" : ""}`}
                    role="progressbar"
                    aria-label="Password requirements"
                    aria-valuemin={0}
                    aria-valuemax={4}
                    aria-valuenow={passwordStrength}
                    aria-valuetext={passwordStrength === 4 ? "Password meets all requirements" : `${passwordStrength} of 4 requirements met`}
                  >
                    <span style={{ width: `${passwordStrength * 25}%` }} />
                  </div>
                  <small>
                    {passwordStrength === 4
                      ? "Password meets all requirements."
                      : "Use 10+ characters with uppercase, lowercase, and a number."}
                  </small>
                </div>
              )}
              {profileOpen && currentUser && (
                <div className="account-layer" onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setProfileOpen(false);
                }}>
                  <section className="account-dialog profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title">
                    <button className="close-button account-close" type="button" aria-label="Close profile" onClick={() => setProfileOpen(false)}>×</button>
                    <p className="eyebrow"><span /> Your Vellise account</p>
                    <h2 id="profile-title">My Profile</h2>
                    <div className="profile-details">
                      <div><span>Name</span><strong>{currentUser.name}</strong></div>
                      <div><span>Email</span><strong>{currentUser.email}</strong></div>
                      <div><span>Account type</span><strong>{currentUser.role === "customer" ? "Buyer" : currentUser.role === "seller" ? "Seller" : "Delivery rider"}</strong></div>
                      {currentUser.storeName && <div><span>Store</span><strong>{currentUser.storeName}</strong></div>}
                    </div>
                    <button className="button button-dark account-submit" type="button" onClick={() => setProfileOpen(false)}>Close</button>
                  </section>
                </div>
              )}
              <button className="button button-dark account-submit" type="submit" disabled={accountBusy}>
              {accountBusy ? <><span className="loading-spinner" aria-hidden="true" />{accountMode === "login" ? "Signing in..." : accountMode === "signup" ? "Creating account..." : accountMode === "forgot" ? "Sending instructions..." : "Updating password..."}</> : <>{accountMode === "forgot" ? "Send reset instructions" : accountMode === "reset" ? "Reset password" : accountMode === "login" ? "Log in" : "Create account"}<ArrowUpRightIcon /></>}
              </button>
              {accountMode === "login" && pendingVerificationEmail && (
                <button
                  className="text-button back-to-login"
                  type="button"
                  disabled={accountBusy}
                  onClick={async () => {
                    setAccountBusy(true);
                    setAccountNotice("");
                    try {
                      const result = await apiRequest<{ message: string }>("/auth/resend-verification", {
                        method: "POST",
                        body: JSON.stringify({ email: pendingVerificationEmail }),
                      });
                      setAccountNotice(result.message);
                    } catch (error) {
                      setAccountNotice(error instanceof Error ? error.message : "Could not resend the verification link.");
                    } finally {
                      setAccountBusy(false);
                    }
                  }}
                >
                  Resend verification email
                </button>
              )}
              {(accountMode === "forgot" || accountMode === "reset") && (
                <button
                  className="text-button back-to-login"
                  type="button"
                  disabled={accountBusy}
                  onClick={() => { setAccountMode("login"); setAccountNotice(""); }}
                >
                  Back to log in
                </button>
              )}
              {accountNotice && <p className="account-notice" role="status">{accountNotice}</p>}
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export default App;
