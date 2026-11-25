import { useMemo, useState } from "react";
import { products, type Product } from "./products";
import { apiRequest } from "./api";

type Cart = Record<number, number>;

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
const eyeCategories = ["Eyes", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters"];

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
        <button
          className="quick-add"
          type="button"
          aria-label={`Add ${product.name} to bag`}
          onClick={() => onAdd(product)}
        >
          <span aria-hidden="true">+</span>
          <span className="quick-add-label">Add to bag</span>
        </button>
      </div>
      <div className="product-info">
        <div>
          <p className="product-category">{product.category}</p>
          <h3>{product.name}</h3>
          <p className="product-description">{product.description}</p>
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
  const [newsletterJoined, setNewsletterJoined] = useState(false);
  const [newsletterNotice, setNewsletterNotice] = useState("");
  const [accountMode, setAccountMode] = useState<"login" | "signup" | "forgot">("login");
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountNotice, setAccountNotice] = useState("");
  const [accountBusy, setAccountBusy] = useState(false);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        activeCategory === "All" ||
        (activeCategory === "Eyes" && eyeCategories.includes(product.category)) ||
        product.category === activeCategory;
      const matchesSearch =
        !query ||
        `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search]);

  const cartItems = products.filter((product) => cart[product.id]);
  const itemCount = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  const subtotal = cartItems.reduce(
    (total, product) => total + product.price * cart[product.id],
    0,
  );

  function addToCart(product: Product) {
    setCart((current) => ({ ...current, [product.id]: (current[product.id] ?? 0) + 1 }));
    setCartOpen(true);
  }

  function updateQuantity(productId: number, amount: number) {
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
            <div className="category-tabs" role="group" aria-label="Filter products by category">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={category === activeCategory ? "category-tab active" : "category-tab"}
                  aria-pressed={category === activeCategory}
                  onClick={(event) => {
                    setActiveCategory(category);
                    event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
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
          {filteredProducts.length > 0 ? (
            <div className="product-grid">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} onAdd={addToCart} />
              ))}
            </div>
          ) : (
            <div className="empty-results">
              <span aria-hidden="true">✳</span>
              <p>No little favorites found. Try another search.</p>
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
                          <button type="button" aria-label="Remove one" onClick={() => updateQuantity(product.id, -1)}>−</button>
                          <span>{cart[product.id]}</span>
                          <button type="button" aria-label="Add one" onClick={() => updateQuantity(product.id, 1)}>+</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="cart-summary">
                  <div><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div>
                  <p>Shipping and taxes calculated at checkout.</p>
                  <button className="button button-dark checkout-button" type="button" disabled>
                    Checkout <span aria-hidden="true">↗</span>
                  </button>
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
            <h2 id="account-title">
              {accountMode === "login"
                ? "Welcome back."
                : accountMode === "signup"
                  ? "Join the good stuff."
                  : "A fresh start."}
            </h2>
            <p className="account-intro">
              {accountMode === "login"
                ? "Log in to pick up where your beauty ritual left off."
                : accountMode === "signup"
                  ? "Create an account for a little more lovely in your day."
                  : "Enter the email address linked to your account and we’ll help you get back in."}
            </p>
            {accountMode !== "forgot" && (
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
            )}
            <form className="account-form" onSubmit={async (event) => {
              event.preventDefault();
              if (accountMode === "forgot") {
                setAccountNotice("Password reset email isn’t set up yet, so no email was sent.");
                return;
              }
              const form = event.currentTarget;
              const formData = new FormData(form);
              const payload = Object.fromEntries(formData.entries());
              setAccountBusy(true);
              setAccountNotice("");
              try {
                const result = await apiRequest<{ token: string }>(`/auth/${accountMode === "login" ? "login" : "register"}`, {
                  method: "POST",
                  body: JSON.stringify(payload),
                });
                window.localStorage.setItem("vellise-token", result.token);
                setAccountNotice(accountMode === "login" ? "You're logged in." : "Your account has been created.");
              } catch (error) {
                setAccountNotice(error instanceof Error ? error.message : "Account access failed. Please try again.");
              } finally {
                setAccountBusy(false);
              }
            }}>
              {accountMode === "signup" && (
                <label>
                  Your name
                  <input type="text" name="name" autoComplete="name" placeholder="Your name" required />
                </label>
              )}
              <label>
                Email address
                <input type="email" name="email" autoComplete="email" placeholder="you@example.com" required />
              </label>
              {accountMode !== "forgot" && (
                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    autoComplete={accountMode === "login" ? "current-password" : "new-password"}
                    placeholder="At least 8 characters"
                    minLength={8}
                    required
                  />
                </label>
              )}
              {accountMode === "login" && (
                <button
                  className="text-button forgot-password"
                  type="button"
                  onClick={() => { setAccountMode("forgot"); setAccountNotice(""); }}
                >
                  Forgot password?
                </button>
              )}
              <button className="button button-dark account-submit" type="submit" disabled={accountBusy}>
                {accountBusy
                  ? "Please wait..."
                  : accountMode === "forgot"
                    ? "Request a reset link"
                    : accountMode === "login"
                      ? "Log in"
                      : "Create account"} {!accountBusy && <span aria-hidden="true">↗</span>}
              </button>
              {accountMode === "forgot" && (
                <button
                  className="text-button back-to-login"
                  type="button"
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
