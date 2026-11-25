import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "./api";
import { CustomerOrders } from "./CustomerOrders";
import { DeliveryDashboard } from "./DeliveryDashboard";
import { SellerDashboard } from "./SellerDashboard";
import type { Account, Product } from "./marketplaceTypes";

type Cart = Record<string, number>;
type Dashboard = "seller" | "delivery" | "orders" | null;
type ApiProduct = Product & { _id: string; seller: { _id: string; storeName: string } };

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
type CategoryFilter = (typeof categories)[number];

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

function ProductCard({
  product,
  onAdd,
}: {
  product: Product;
  onAdd: (product: Product) => void;
}) {
  return (
    <article className="product-card">
      <div className={`product-image ${product.tone}`}>
        <img src={product.image} alt={product.imageAlt} loading="lazy" />
        {product.badge && <span className="product-badge">{product.badge}</span>}
        {product.stock === 0 && <span className="product-badge stock-badge">Sold out</span>}
        <button
          className="quick-add"
          type="button"
          aria-label={product.stock === 0 ? `${product.name} is sold out` : `Add ${product.name} to bag`}
          disabled={typeof product.id !== "string" || product.stock === 0}
          onClick={() => onAdd(product)}
        >
          {typeof product.id === "string" && product.stock !== 0 ? <><span aria-hidden="true">+</span><span className="quick-add-label">Add to bag</span></> : <span className="quick-add-label">{product.stock === 0 ? "Sold out" : "Preview"}</span>}
        </button>
      </div>
      <div className="product-info">
        <div>
          <p className="product-category">{product.category}</p>
          <h3>{product.name}</h3>
          <p className="product-description">{product.description}</p>
          {product.sellerName && <p className="product-seller">Sold by {product.sellerName}</p>}
        </div>
        <span className="product-price">${product.price.toFixed(2)}</span>
      </div>
    </article>
  );
}

function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Cart>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [catalogNotice, setCatalogNotice] = useState("");
  const [currentUser, setCurrentUser] = useState<Account | null>(() => {
    try {
      const saved = window.localStorage.getItem("vellise-user");
      return saved ? JSON.parse(saved) as Account : null;
    } catch {
      return null;
    }
  });
  const [dashboard, setDashboard] = useState<Dashboard>(null);
  const [newsletterJoined, setNewsletterJoined] = useState(false);
  const [newsletterNotice, setNewsletterNotice] = useState("");
  const [accountMode, setAccountMode] = useState<"login" | "signup">("login");
  const [signupRole, setSignupRole] = useState<"customer" | "seller" | "delivery">("customer");
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountNotice, setAccountNotice] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);

  useEffect(() => {
    apiRequest<ApiProduct[]>("/products")
      .then((result) => setStoreProducts(result.map((product) => ({
        ...product,
        id: product._id,
        sellerId: product.seller?._id ?? product.sellerId,
        sellerName: product.seller?.storeName ?? product.sellerName,
      }))))
      .catch((error: unknown) => setCatalogNotice(error instanceof Error ? error.message : "The product catalog could not be loaded."));
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return storeProducts.filter((product) => {
      const matchesCategory =
        activeCategory === "All" || product.category === activeCategory;
      const matchesSearch =
        !query ||
        `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search, storeProducts]);

  const cartItems = storeProducts.filter((product) => cart[String(product.id)]);
  const itemCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const subtotal = cartItems.reduce(
    (total, product) => total + product.price * cart[String(product.id)],
    0,
  );

  function addToCart(product: Product) {
    if (typeof product.id !== "string" || !product.sellerId) return;
    const currentSellerId = cartItems[0]?.sellerId;
    if (currentSellerId && currentSellerId !== product.sellerId) {
      setCheckoutNotice("Please place separate orders for products from different sellers.");
      setCartOpen(true);
      return;
    }
    const productQuantity = cart[String(product.id)] ?? 0;
    if (product.stock !== undefined && productQuantity >= product.stock) {
      setCheckoutNotice("There is not enough stock to add another one.");
      setCartOpen(true);
      return;
    }
    setCheckoutNotice("");
    setCart((current) => ({ ...current, [String(product.id)]: (current[String(product.id)] ?? 0) + 1 }));
    setCartOpen(true);
  }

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
    const formData = new FormData(event.currentTarget);
    const deliveryAddress = Object.fromEntries(formData.entries());
    setCheckoutBusy(true);
    setCheckoutNotice("");
    try {
      await apiRequest("/orders", {
        method: "POST",
        body: JSON.stringify({
          items: cartItems.map((product) => ({
            productId: String(product.id),
            quantity: cart[String(product.id)],
          })),
          deliveryAddress,
        }),
      });
      setCart({});
      setCartOpen(false);
      setCheckoutOpen(false);
      setDashboard("orders");
    } catch (error) {
      setCheckoutNotice(error instanceof Error ? error.message : "The order could not be placed.");
    } finally {
      setCheckoutBusy(false);
    }
  }

  function signOut() {
    window.localStorage.removeItem("vellise-token");
    window.localStorage.removeItem("vellise-user");
    setCurrentUser(null);
    setDashboard(null);
    setCart({});
  }

  if (dashboard === "seller" && currentUser?.role === "seller") {
    return <SellerDashboard user={currentUser} onExit={() => setDashboard(null)} />;
  }
  if (dashboard === "delivery" && currentUser?.role === "delivery") {
    return <DeliveryDashboard user={currentUser} onExit={() => setDashboard(null)} />;
  }
  if (dashboard === "orders" && currentUser?.role === "customer") {
    return <CustomerOrders user={currentUser} onExit={() => setDashboard(null)} />;
  }

  return (
    <>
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
        </nav>
        <div className="header-actions">
          {currentUser ? (
            <>
              <button className="account-button" type="button" onClick={() => {
                if (currentUser.role === "seller") setDashboard("seller");
                else if (currentUser.role === "delivery") setDashboard("delivery");
                else setDashboard("orders");
              }}>
                {currentUser.role === "seller" ? "Seller studio" : currentUser.role === "delivery" ? "Deliveries" : "My orders"}
              </button>
              <button className="account-button" type="button" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <button
              className="account-button"
              type="button"
              onClick={() => {
                setAccountMode("login");
                setAccountNotice("");
                setAccountOpen(true);
              }}
            >
              Log in <span aria-hidden="true">/</span> Sign up
            </button>
          )}
          <label className="search-control">
            <SearchIcon />
            <span className="visually-hidden">Search products</span>
            <input
              type="search"
              placeholder="Search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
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
        </div>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="eyebrow"><span /> Beauty, in your own light</p>
            <h1>Feel good<br />in your <em>own skin.</em></h1>
            <p className="hero-description">
              Thoughtful beauty essentials made to meet you where you are — and celebrate every
              shade of you.
            </p>
            <a className="button button-dark" href="#shop">
              Find your favorites <span aria-hidden="true">↗</span>
            </a>
            <div className="hero-note">
              <span className="sparkle" aria-hidden="true">✳</span>
              <span>Made for real life.<br /><strong>And all the moments in it.</strong></span>
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="visual-stage">
              <div className="visual-card visual-card-large">
                <img
                  src="/images/bg.jpg"
                  alt=""
                />
              </div>
              <div className="visual-card visual-card-small">
                <img
                  src="/images/bg.jpg"
                  alt=""
                />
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
          <span>Beauty for every body</span><i>✳</i>
          <span>Kind to your skin</span><i>✳</i>
          <span>Made to feel like you</span><i>✳</i>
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
            <div className="category-tabs" aria-label="Filter products by category">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={category === activeCategory ? "category-tab active" : "category-tab"}
                  aria-pressed={category === activeCategory}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
            <span className="result-count">{filteredProducts.length} little favorites</span>
          </div>
          {catalogNotice && <p className="portal-notice" role="status">{catalogNotice}</p>}
          {filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} onAdd={addToCart} />
              ))}
            </div>
          ) : (
            <div className="empty-results">
              <span aria-hidden="true">✳</span>
              <p>{catalogNotice ? "The shop is temporarily unavailable." : storeProducts.length === 0 ? "No products are listed yet. Sellers can add products from Seller studio." : "No little favorites found. Try another search."}</p>
              <button type="button" onClick={() => { setSearch(""); setActiveCategory("All"); }}>
                Clear filters
              </button>
            </div>
          )}
        </section>

        <section className="newsletter">
          <span className="newsletter-flower" aria-hidden="true">✳</span>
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
              {newsletterJoined ? "You're on the list" : "Join us"} {!newsletterJoined && <span aria-hidden="true">↗</span>}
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
          <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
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
                    <div className="cart-item" key={product.id}>
                      <img src={product.image} alt="" />
                      <div className="cart-item-details">
                        <h3>{product.name}</h3>
                        <span>${product.price.toFixed(2)}</span>
                        <div className="quantity-control" aria-label={`Quantity of ${product.name}`}>
                          <button type="button" aria-label="Remove one" onClick={() => updateQuantity(String(product.id), -1)}>−</button>
                          <span>{cart[String(product.id)]}</span>
                          <button
                            type="button"
                            aria-label="Add one"
                            disabled={product.stock !== undefined && cart[String(product.id)] >= product.stock}
                            onClick={() => addToCart(product)}
                          >+</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="cart-summary">
                  <div><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div>
                  <div><span>Delivery</span><strong>$5.00</strong></div>
                  <div><span>Total · cash on delivery</span><strong>${(subtotal + 5).toFixed(2)}</strong></div>
                  {!checkoutOpen ? <button className="button button-dark checkout-button" type="button" onClick={() => {
                    if (!currentUser) {
                      setAccountMode("login");
                      setAccountNotice("Sign in with a customer account to place an order.");
                      setAccountOpen(true);
                      setCartOpen(false);
                    } else if (currentUser.role !== "customer") {
                      setCheckoutNotice("Only customer accounts can place orders.");
                    } else {
                      setCheckoutNotice("");
                      setCheckoutOpen(true);
                    }
                  }}>
                    Continue to delivery details <span aria-hidden="true">↗</span>
                  </button>
                  : (
                    <form className="checkout-form" onSubmit={placeOrder}>
                      <h3>Your delivery address</h3>
                      <label>Recipient name<input name="name" minLength={2} maxLength={80} required /></label>
                      <label>Phone number<input name="phone" type="tel" pattern="\\+?[0-9][0-9\\s()\\-]{6,19}" title="Enter a valid phone number" required /></label>
                      <label>Street address<input name="addressLine" minLength={5} maxLength={200} required /></label>
                      <div className="portal-form-row">
                        <label>City<input name="city" minLength={2} maxLength={80} required /></label>
                        <label>Region<input name="region" minLength={2} maxLength={80} required /></label>
                      </div>
                      <label>Postal code<input name="postalCode" minLength={3} maxLength={12} pattern="[A-Za-z0-9 -]{3,12}" required /></label>
                      {checkoutNotice && <p className="portal-notice" role="alert">{checkoutNotice}</p>}
                      <button className="button button-dark checkout-button" type="submit" disabled={checkoutBusy || cartItems.length === 0}>
                        {checkoutBusy ? "Placing order..." : "Place COD order"} {!checkoutBusy && <span aria-hidden="true">↗</span>}
                      </button>
                      <button className="portal-secondary" type="button" onClick={() => setCheckoutOpen(false)}>Back to bag</button>
                    </form>
                  )}
                  {!checkoutOpen && checkoutNotice && <p className="portal-notice" role="alert">{checkoutNotice}</p>}
                </div>
              </>
            ) : (
              <div className="empty-cart">
                <span aria-hidden="true">✳</span>
                <h3>Your bag is taking a little break.</h3>
                <p>Find something lovely to bring home.</p>
                <button className="button button-dark" type="button" onClick={() => setCartOpen(false)}>Explore the good stuff</button>
              </div>
            )}
          </aside>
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
            <h2 id="account-title">{accountMode === "login" ? "Welcome back." : "Join the good stuff."}</h2>
            <p className="account-intro">
              {accountMode === "login"
                ? "Log in to pick up where your beauty ritual left off."
                : "Create an account for a little more lovely in your day."}
            </p>
            <div className="account-tabs" aria-label="Choose account action">
              <button
                type="button"
                className={accountMode === "login" ? "active" : ""}
                aria-pressed={accountMode === "login"}
                onClick={() => { setAccountMode("login"); setAccountNotice(""); }}
              >
                Log in
              </button>
              <button
                type="button"
                className={accountMode === "signup" ? "active" : ""}
                aria-pressed={accountMode === "signup"}
                onClick={() => { setAccountMode("signup"); setAccountNotice(""); }}
              >
                Sign up
              </button>
            </div>
            <form className="account-form" onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const formData = new FormData(form);
              const payload = Object.fromEntries(formData.entries());
              setAccountBusy(true);
              setAccountNotice("");
              try {
                const result = await apiRequest<{ token: string; user: Account }>(`/auth/${accountMode === "login" ? "login" : "register"}`, {
                  method: "POST",
                  body: JSON.stringify(payload),
                });
                window.localStorage.setItem("vellise-token", result.token);
                window.localStorage.setItem("vellise-user", JSON.stringify(result.user));
                setCurrentUser(result.user);
                setAccountNotice(accountMode === "login" ? "You're logged in." : "Your account has been created.");
              } catch (error) {
                setAccountNotice(error instanceof Error ? error.message : "Account access failed. Please try again.");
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
                    <option value="delivery">Delivery person</option>
                  </select></label>
                  {signupRole === "seller" && <label>Store name<input type="text" name="storeName" minLength={2} maxLength={100} placeholder="Your store name" required /></label>}
                </>
              )}
              <label>
                Email address
                <input type="email" name="email" autoComplete="email" placeholder="you@example.com" required />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={accountMode === "login" ? "current-password" : "new-password"}
                  placeholder="10+ chars, upper/lowercase and number"
                  minLength={10}
                  maxLength={72}
                  pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{10,72}"
                  required
                />
              </label>
              <button className="button button-dark account-submit" type="submit" disabled={accountBusy}>
                {accountBusy ? "Please wait..." : accountMode === "login" ? "Log in" : "Create account"} {!accountBusy && <span aria-hidden="true">↗</span>}
              </button>
              {accountNotice && <p className="account-notice" role="status">{accountNotice}</p>}
            </form>
          </section>
        </div>
      )}
    </>
  );
}

export default App;
