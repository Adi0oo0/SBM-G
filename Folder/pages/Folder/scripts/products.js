// ============================================================
// SBM&G — Products JS | Database Fetch + Filters + Interactions
// ============================================================

// Global array to hold the fetched data
window.PRODUCTS_DATA = [];

// ============================================================
// DATABASE MANAGEMENT
// ============================================================
async function fetchProductsDatabase() {
  try {
    // Adjust the path below if your JSON is located elsewhere
    const response = await fetch('Folder/data/products_db.json');
    if (!response.ok) throw new Error("Database fetch failed");
    
    window.PRODUCTS_DATA = await response.json();
    
    // Initialize the page ONLY after data is loaded
    initializeProductPage();
  } catch (error) {
    console.error("Error loading products database:", error);
    document.getElementById("products-gallery-container").innerHTML = `
      <div class="gallery-empty">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <p>Failed to load product database.</p>
        <span>Please ensure you are running a local server to fetch the JSON file.</span>
      </div>
    `;
  }
}

// Initialize all features once data is ready
function initializeProductPage() {
  setupFilters();
  renderGalleryGrid(window.PRODUCTS_DATA);
  setupModalTabToggles();
  setupGlobalModalClosers();
  setupModalInteractions();
  renderRecommendationsDeck();
}

// ============================================================
// SECURE COOKIE CONSENT & STORAGE STATE
// ============================================================
const SecureSession = {
  _sessionKey: "sbmg_session_id",
  _consentKey: "sbmg_cookie_consent",

  init() {
    let sid = this.getCookie(this._sessionKey);
    const consent = localStorage.getItem(this._consentKey);

    if (!sid) {
      sid = typeof crypto !== 'undefined' && crypto.randomUUID 
            ? crypto.randomUUID() 
            : 'sess-' + Math.random().toString(36).substring(2, 15);
      
      if (consent === "accepted" || !consent) {
        const isSecure = location.protocol === 'https:' ? ';Secure' : '';
        const d = new Date();
        d.setTime(d.getTime() + (30 * 24 * 60 * 60 * 1000));
        document.cookie = `${this._sessionKey}=${sid};expires=${d.toUTCString()};path=/;SameSite=Strict${isSecure}`;
      }
    }
    return sid;
  },

  initBanner() {
    const consent = localStorage.getItem(this._consentKey);
    const banner = document.getElementById("cookie-banner");

    if (!consent && banner) {
      setTimeout(() => {
        banner.classList.add("active");
        banner.setAttribute("aria-hidden", "false");
      }, 500); 
      this.setupListeners(banner);
    }
  },

  getCookie(name) {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? match[2] : null;
  },

  clearSessionCookies() {
    document.cookie = `${this._sessionKey}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;SameSite=Strict`;
  },

  setupListeners(banner) {
    const acceptBtn = document.getElementById("cookie-accept-btn");
    const denyBtn = document.getElementById("cookie-deny-btn");

    if (acceptBtn) acceptBtn.addEventListener("click", () => {
        localStorage.setItem(this._consentKey, "accepted");
        this.closeBanner(banner);
        window.location.reload();
    });

    if (denyBtn) denyBtn.addEventListener("click", () => {
        localStorage.setItem(this._consentKey, "refused");
        this.clearSessionCookies();
        this.closeBanner(banner);
        window.location.reload();
    });
  },

  closeBanner(banner) {
    banner.classList.remove("active");
    banner.setAttribute("aria-hidden", "true");
  }
};

const currentSessionId = SecureSession.init();

document.addEventListener("DOMContentLoaded", () => {
  SecureSession.initBanner();
  injectCartDrawer();
  wireCartIcons();
  updateAllBadges();
  
  // Kick off the database fetch
  fetchProductsDatabase();
});

const CartStore = {
  _key: "sbmg_secure_cart",
  
  get() { 
    try { 
      const data = JSON.parse(localStorage.getItem(this._key)); 
      if (data && data.sessionId === currentSessionId) return data.items || [];
      return []; 
    } catch { return []; } 
  },
  
  save(items) { 
    const payload = { sessionId: currentSessionId, updatedAt: new Date().toISOString(), items: items };
    localStorage.setItem(this._key, JSON.stringify(payload)); 
    this._notify(); 
  },
  
  add(productId, qty = 1) {
    const items = this.get();
    const idx = items.findIndex(i => i.id === productId);
    if (idx > -1) {
      items[idx].qty += qty;
    } else {
      const product = window.PRODUCTS_DATA.find(p => p.id === productId);
      if (product) items.push({ id: productId, qty: qty, title: product.title, price: product.price, image: product.image });
    }
    this.save(items);
  },
  
  remove(productId) {
    const items = this.get().filter(i => i.id !== productId);
    this.save(items);
  },
  
  updateQty(productId, delta) {
    const items = this.get();
    const idx = items.findIndex(i => i.id === productId);
    if (idx > -1) {
      items[idx].qty = Math.max(0, items[idx].qty + delta);
      if (items[idx].qty === 0) items.splice(idx, 1);
    }
    this.save(items);
  },
  
  total() { return this.get().reduce((sum, i) => sum + i.qty, 0); },
  subtotal() { return this.get().reduce((sum, i) => sum + i.qty * i.price, 0).toFixed(2); },
  _notify() { window.dispatchEvent(new CustomEvent("cartUpdated")); }
};



// ============================================================
// CART DRAWER UI
// ============================================================
function injectCartDrawer() {
  if (document.getElementById("cart-drawer")) return;
  const drawer = document.createElement("div");
  drawer.id = "cart-drawer";
  drawer.innerHTML = `
    <div class="cart-drawer-backdrop" id="cart-backdrop"></div>
    <aside class="cart-drawer-panel" id="cart-panel" aria-label="Shopping Cart">
      <div class="cart-drawer-header">
        <h2 class="cart-drawer-title">Order Batch <span class="cart-header-count" id="cart-header-count">0</span></h2>
        <button class="cart-close-btn" id="cart-close-btn" aria-label="Close cart"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="cart-drawer-body" id="cart-body">
        <div class="cart-empty-state" id="cart-empty"><i class="fa-solid fa-box-open"></i><p>Your batch is empty</p><span>Add slabs from the gallery to begin</span></div>
        <ul class="cart-items-list" id="cart-items-list"></ul>
      </div>
      <div class="cart-drawer-footer" id="cart-footer">
        <div class="cart-subtotal-row"><span>Subtotal</span><span class="cart-subtotal-val" id="cart-subtotal">$0.00</span></div>
        <p class="cart-note">Shipping & taxes calculated at checkout</p>
        <button class="btn btn-primary cart-checkout-btn" id="cart-checkout-btn"><i class="fa-solid fa-lock"></i> Proceed to Checkout</button>
        <button class="btn btn-secondary cart-continue-btn" id="cart-continue-btn">Continue Browsing</button>
      </div>
    </aside>
  `;
  document.body.appendChild(drawer);

  document.getElementById("cart-backdrop").addEventListener("click", closeCart);
  document.getElementById("cart-close-btn").addEventListener("click", closeCart);
  
  document.getElementById("cart-continue-btn").addEventListener("click", closeCart);
  
  const checkoutBtn = document.getElementById("cart-checkout-btn");
  if(checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
      window.location.href = "checkout.html";
    });
  }

  window.addEventListener("keydown", e => { if (e.key === "Escape" && document.getElementById("cart-drawer").classList.contains("open")) closeCart(); });
}

function openCart() {
  renderCartDrawer();
  document.getElementById("cart-drawer").classList.add("open");
  document.body.classList.add("cart-open");
}
function closeCart() {
  document.getElementById("cart-drawer").classList.remove("open");
  document.body.classList.remove("cart-open");
}

function renderCartDrawer() {
  const items = CartStore.get();
  const listEl = document.getElementById("cart-items-list");
  const emptyEl = document.getElementById("cart-empty");
  const footerEl = document.getElementById("cart-footer");

  document.getElementById("cart-header-count").textContent = CartStore.total();
  document.getElementById("cart-subtotal").textContent = `$${CartStore.subtotal()}`;

  if (items.length === 0) {
    emptyEl.style.display = "flex"; listEl.style.display = "none"; footerEl.style.display = "none"; return;
  }
  emptyEl.style.display = "none"; listEl.style.display = "flex"; footerEl.style.display = "flex";

  listEl.innerHTML = items.map(item => `
    <li class="cart-item" data-id="${item.id}">
      <div class="cart-item-img"><img src="${item.image}" alt="${item.title}"></div>
      <div class="cart-item-info">
        <p class="cart-item-title">${item.title}</p>
        <span class="cart-item-price">$${item.price.toFixed(2)} / SqFt</span>
        <div class="cart-item-qty">
          <button class="qty-btn qty-minus" data-id="${item.id}">−</button>
          <span class="qty-val">${item.qty}</span>
          <button class="qty-btn qty-plus" data-id="${item.id}">+</button>
        </div>
      </div>
      <button class="cart-item-remove" data-id="${item.id}"><i class="fa-solid fa-trash-can"></i></button>
    </li>
  `).join("");

  listEl.querySelectorAll(".qty-minus").forEach(btn => btn.addEventListener("click", () => { CartStore.updateQty(btn.dataset.id, -1); renderCartDrawer(); updateAllBadges(); }));
  listEl.querySelectorAll(".qty-plus").forEach(btn => btn.addEventListener("click", () => { CartStore.updateQty(btn.dataset.id, 1); renderCartDrawer(); updateAllBadges(); }));
  listEl.querySelectorAll(".cart-item-remove").forEach(btn => btn.addEventListener("click", () => { CartStore.remove(btn.dataset.id); renderCartDrawer(); updateAllBadges(); }));
}

function updateAllBadges() {
  const total = CartStore.total();
  document.querySelectorAll(".cart-badge").forEach(badge => {
    badge.textContent = total;
    badge.classList.toggle("hidden-badge", total === 0);
  });
}
function pulseCartBadge() {
  document.querySelectorAll(".cart-badge").forEach(badge => {
    badge.style.transform = "scale(1.5)"; badge.style.backgroundColor = "#2a9d8f";
    setTimeout(() => { badge.style.transform = "scale(1)"; badge.style.backgroundColor = ""; }, 350);
  });
}
function addToCart(productId, qty = 1, buttonEl = null) {
  CartStore.add(productId, qty);
  updateAllBadges();
  pulseCartBadge();
  if (buttonEl) {
    const icon = buttonEl.querySelector("i");
    const origClass = icon ? icon.className : null;
    buttonEl.classList.add("cart-added");
    if (icon) icon.className = "fa-solid fa-check";
    setTimeout(() => {
      buttonEl.classList.remove("cart-added");
      if (icon && origClass) icon.className = origClass;
    }, 1200);
  }
}

// ============================================================
// MULTI-SELECT FILTERS
// ============================================================
const activeFilters = {
  category: new Set(),
  location: new Set(),
  tags: new Set()
};

function setupFilters() {
  // Panel Toggle
  const toggleBtn = document.getElementById("toggle-filter-panel-btn");
  const panel = document.getElementById("advanced-filter-panel");
  const btnText = document.getElementById("filter-btn-text");
  
  if (toggleBtn && panel) {
    toggleBtn.addEventListener("click", () => {
      panel.classList.toggle("hidden");
      if (panel.classList.contains("hidden")) {
        btnText.innerText = "Show Advanced Filters";
      } else {
        btnText.innerText = "Hide Filters";
      }
    });
  }

  // Populate dynamic properties/tags
  const allTags = [...new Set(PRODUCTS_DATA.flatMap(p => p.tags || []))];
  const tagsContainer = document.getElementById("dynamic-tags-container");
  if (tagsContainer) {
    tagsContainer.innerHTML = allTags.map(tag => `
      <button class="filter-chip" data-type="tags" data-val="${tag}">${tag}</button>
    `).join("");
  }

  // Attach chip click listeners
  document.querySelectorAll(".filter-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      const type = chip.getAttribute("data-type");
      const val = chip.getAttribute("data-val");

      if (activeFilters[type].has(val)) {
        activeFilters[type].delete(val);
        chip.classList.remove("active");
      } else {
        activeFilters[type].add(val);
        chip.classList.add("active");
      }
      applyFilters();
    });
  });
}

function applyFilters() {
  const filtered = PRODUCTS_DATA.filter(p => {
    // Check Category (OR logic within, AND across)
    const catMatch = activeFilters.category.size === 0 || activeFilters.category.has(p.category);
    
    // Check Location
    const locMatch = activeFilters.location.size === 0 || 
                     (p.locations && p.locations.some(l => activeFilters.location.has(l)));
    
    // Check Tags
    const tagMatch = activeFilters.tags.size === 0 || 
                     (p.tags && p.tags.some(t => activeFilters.tags.has(t)));

    return catMatch && locMatch && tagMatch;
  });
  renderGalleryGrid(filtered);
}

// ============================================================
// GALLERY RENDER
// ============================================================
function renderGalleryGrid(items) {
  const container = document.getElementById("products-gallery-container");
  if (!container) return;

  container.innerHTML = "";
  if (items.length === 0) {
    container.innerHTML = `<div class="gallery-empty"><i class="fa-solid fa-layer-group"></i><p>No slabs match your filters</p><span>Try removing some selections</span></div>`;
    return;
  }

  items.forEach((product, i) => {
    const card = document.createElement("div");
    card.className = "product-card gallery-card-item";
    card.style.animationDelay = `${i * 60}ms`;

    const badgeHTML = product.badge ? `<div class="product-badge">${product.badge}</div>` : "";
    const tagsHTML = (product.tags || []).slice(0, 3).map(t => `<span class="product-tag-chip">${t}</span>`).join("");

    card.innerHTML = `
      ${badgeHTML}
      <div class="product-image">
        <img src="${product.image}" alt="${product.title}" loading="lazy">
        <div class="product-img-overlay">
          <span class="overlay-view-label"><i class="fa-solid fa-expand"></i> View Specs</span>
        </div>
      </div>
      <div class="product-details">
        <div class="product-tags-row">${tagsHTML}</div>
        <span class="sub-heading" style="font-size:0.72rem;margin-bottom:0.25rem;">
          ${product.category.toUpperCase()}
        </span>
        <h3 class="product-title">${product.title}</h3>
        <div class="product-footer">
          <span class="product-price">$${product.price.toFixed(2)} <small>/ SqFt</small></span>
          <button class="btn-add-cart gallery-direct-cart-btn" aria-label="Add to cart" data-id="${product.id}">
            <i class="fa-solid fa-plus"></i>
          </button>
        </div>
      </div>
    `;

    card.addEventListener("click", e => {
      if (e.target.closest(".gallery-direct-cart-btn")) { e.stopPropagation(); return; }
      openProductModal(product);
    });
    card.querySelector(".gallery-direct-cart-btn").addEventListener("click", e => {
      e.stopPropagation();
      addToCart(product.id, 1, e.currentTarget);
    });
    container.appendChild(card);
  });
}

// ============================================================
// MODAL STATE & INTERACTIONS
// ============================================================
let CURRENT_ACTIVE_PRODUCT = null;
let modalSelectedQty = 1;

function openProductModal(product) {
  CURRENT_ACTIVE_PRODUCT = product;
  const modal = document.getElementById("product-detail-modal");
  if (!modal) return;

  // Basic Info
  document.getElementById("modal-display-img").src = product.image;
  document.getElementById("modal-display-tag").innerText = product.category;
  document.getElementById("modal-product-title").innerText = product.title;
  document.getElementById("modal-product-price").innerText = `$${product.price.toFixed(2)} / SqFt`;
  document.getElementById("spec-strength").innerText = product.specs.strength;
  document.getElementById("spec-absorption").innerText = product.specs.absorption;
  document.getElementById("spec-density").innerText = product.specs.density;
  
  const typesList = document.getElementById("types-highlights-render");
  typesList.innerHTML = product.types.map(t => `<li>${t}</li>`).join("");
  document.getElementById("about-material-text").innerText = product.about;

// Tags row
  const tagsEl = document.getElementById("modal-tags");
  if (tagsEl && product.tags) {
    tagsEl.innerHTML = product.tags.map(tag => `<span class="modal-tag">${tag}</span>`).join("");
  }

  // --- Interactive Tools Reset ---
  const colorsContainer = document.getElementById("modal-color-swatches");
  const colorLabel = document.getElementById("selected-color-label");
  const thumbnailsContainer = document.getElementById("modal-thumbnails");
  const displayImg = document.getElementById("modal-display-img");

  // Helper function to render thumbnails for a selected color
  function renderThumbnails(images) {
    if (!images || images.length === 0) {
      thumbnailsContainer.style.display = "none";
      return;
    }
    
    thumbnailsContainer.style.display = "flex";
    displayImg.src = images[0]; // Set main image to the first in the array

    thumbnailsContainer.innerHTML = images.map((img, i) => `
      <img class="thumbnail-img ${i === 0 ? 'active' : ''}" src="${img}" data-src="${img}" alt="Thumbnail ${i+1}">
    `).join("");

    // Wire thumbnail clicks to change main image
    thumbnailsContainer.querySelectorAll(".thumbnail-img").forEach(thumb => {
      thumb.addEventListener("click", () => {
        thumbnailsContainer.querySelectorAll(".thumbnail-img").forEach(t => t.classList.remove("active"));
        thumb.classList.add("active");
        
        // Fade effect for smooth transition
        displayImg.style.opacity = 0;
        setTimeout(() => {
          displayImg.src = thumb.getAttribute("data-src");
          displayImg.style.opacity = 1;
        }, 150);
      });
    });
  }

  // Colors & Images Logic
  if (product.colors && product.colors.length > 0) {
    colorsContainer.innerHTML = product.colors.map((c, i) => `
      <div class="color-swatch ${i === 0 ? 'active' : ''}" data-index="${i}" data-name="${c.name}" style="background-color: ${c.hex};"></div>
    `).join("");
    colorLabel.innerText = `- ${product.colors[0].name}`;

    // Initialize with the first color's image set (fallback to main product image if none exist)
    renderThumbnails(product.colors[0].images || [product.image]);

    colorsContainer.querySelectorAll(".color-swatch").forEach((swatch) => {
      swatch.addEventListener("click", () => {
        // Reset active states
        colorsContainer.querySelectorAll(".color-swatch").forEach(s => s.classList.remove("active"));
        swatch.classList.add("active");
        
        // Update Label
        colorLabel.innerText = `- ${swatch.getAttribute("data-name")}`;
        
        // Fetch specific images for this color
        const colorIndex = swatch.getAttribute("data-index");
        const selectedColorImages = product.colors[colorIndex].images || [product.image];
        
        renderThumbnails(selectedColorImages);
      });
    });
  } else {
    // If no colors exist, just show standard finish and single image
    colorsContainer.innerHTML = `<span style="color:#666; font-size:0.8rem;">Standard finish only</span>`;
    colorLabel.innerText = "";
    renderThumbnails([product.image]);
  }

  // Sizes
  const sizesContainer = document.getElementById("modal-size-pills");
  if (product.sizes && product.sizes.length > 0) {
    sizesContainer.innerHTML = product.sizes.map((s, i) => `
      <div class="size-pill ${i===0?'active':''}" data-size="${s}">${s}</div>
    `).join("");
    
    sizesContainer.querySelectorAll(".size-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        sizesContainer.querySelectorAll(".size-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
      });
    });
  }

  // Thickness Slider
  const slider = document.getElementById("modal-thickness-slider");
  const thickVal = document.getElementById("thickness-display");
  slider.value = 20; // reset
  thickVal.innerText = 20;
  // Make sure previous listeners are clean by replacing element or just overriding standard oninput
  slider.oninput = function() { thickVal.innerText = this.value; };

  // Quantity
  modalSelectedQty = 1;
  document.getElementById("modal-qty-display").innerText = modalSelectedQty;

  // Tabs reset
  document.querySelectorAll(".tab-toggle-btn").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".tab-content-panel").forEach(p => p.classList.remove("active"));
  document.querySelector('[data-tab="specs"]').classList.add("active");
  document.getElementById("tab-panel-specs").classList.add("active");

  modal.classList.add("active");
  document.body.classList.add("modal-open");
}

function setupModalInteractions() {
  // Quantity Plus/Minus inside Modal
  const btnMinus = document.getElementById("modal-qty-minus");
  const btnPlus = document.getElementById("modal-qty-plus");
  const disp = document.getElementById("modal-qty-display");
  
  if (btnMinus) btnMinus.addEventListener("click", () => {
    if (modalSelectedQty > 1) { modalSelectedQty--; disp.innerText = modalSelectedQty; }
  });
  if (btnPlus) btnPlus.addEventListener("click", () => {
    modalSelectedQty++; disp.innerText = modalSelectedQty;
  });

  // Modal Add to Cart
  const btnAdd = document.getElementById("modal-add-to-cart-action");
  if (btnAdd) btnAdd.addEventListener("click", () => {
    if (!CURRENT_ACTIVE_PRODUCT) return;
    addToCart(CURRENT_ACTIVE_PRODUCT.id, modalSelectedQty, null);

    const orig = btnAdd.innerHTML;
    btnAdd.innerHTML = `<i class="fa-solid fa-circle-check"></i> Added ${modalSelectedQty} to Batch!`;
    btnAdd.style.backgroundColor = "#2a9d8f";
    btnAdd.disabled = true;
    setTimeout(() => {
      btnAdd.innerHTML = orig;
      btnAdd.style.backgroundColor = "";
      btnAdd.disabled = false;
    }, 1400);
  });
}

function closeModal() {
  const modal = document.getElementById("product-detail-modal");
  if (!modal) return;
  modal.classList.remove("active");
  document.body.classList.remove("modal-open");
  CURRENT_ACTIVE_PRODUCT = null;
}

function setupGlobalModalClosers() {
  const modal = document.getElementById("product-detail-modal");
  const closeBtn = document.getElementById("close-modal-trigger");
  if (!modal || !closeBtn) return;
  closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
  window.addEventListener("keydown", e => { if (e.key === "Escape" && modal.classList.contains("active")) closeModal(); });
}

function setupModalTabToggles() {
  document.querySelectorAll(".tab-toggle-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-toggle-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const panelId = `tab-panel-${btn.getAttribute("data-tab")}`;
      document.querySelectorAll(".tab-content-panel").forEach(p => p.classList.remove("active"));
      const panel = document.getElementById(panelId);
      if (panel) panel.classList.add("active");
    });
  });
}

function wireCartIcons() {
  document.querySelectorAll(".action-icon[aria-label='Cart']").forEach(icon => {
    icon.addEventListener("click", e => { e.preventDefault(); openCart(); });
  });
}

// ============================================================
// RECOMMENDATIONS
// ============================================================
function renderRecommendationsDeck() {
  const deck = document.getElementById("recommendations-render-deck");
  if (!deck) return;
  const items = PRODUCTS_DATA.slice(2, 6);
  deck.innerHTML = items.map(product => `
    <div class="product-card">
      <div class="product-image" style="cursor:pointer;" onclick="openProductModal(PRODUCTS_DATA.find(p=>p.id==='${product.id}'))">
        <img src="${product.image}" alt="${product.title}">
        <div class="product-img-overlay"><span class="overlay-view-label"><i class="fa-solid fa-expand"></i> View Specs</span></div>
      </div>
      <div class="product-details">
        <h3 class="product-title" style="font-size:0.95rem;margin-bottom:0.25rem;">${product.title}</h3>
        <div class="product-footer">
          <span class="product-price" style="font-size:1.05rem;">$${product.price.toFixed(2)}</span>
          <button class="btn-add-cart gallery-direct-cart-btn" aria-label="Add to cart" onclick="event.stopPropagation(); addToCart('${product.id}', 1, this)">
            <i class="fa-solid fa-plus"></i>
          </button>
        </div>
      </div>
    </div>
  `).join("");
}

// ============================================================
// INIT
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
  injectCartDrawer();
  wireCartIcons();
  updateAllBadges();

  setupFilters();
  renderGalleryGrid(PRODUCTS_DATA);
  
  setupModalTabToggles();
  setupGlobalModalClosers();
  setupModalInteractions();
  
  renderRecommendationsDeck();
  window.addEventListener("cartUpdated", updateAllBadges);
});