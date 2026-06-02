// ============================================================
// SBM&G — Global script.js | Mobile Nav + Cart wiring
// ============================================================

// ---- Secure Cart Store Basic (shared across pages) ----
if (typeof CartStore === "undefined") {
  window.CartStoreBasic = {
    _key: "sbmg_secure_cart",
    _cookieName: "sbmg_session_id",
    
    _getSession() {
      const match = document.cookie.match(new RegExp('(^| )' + this._cookieName + '=([^;]+)'));
      return match ? match[2] : null;
    },

    get() { 
      try { 
        const data = JSON.parse(localStorage.getItem(this._key)); 
        if (data && data.sessionId === this._getSession()) {
          return data.items || [];
        }
        return [];
      } catch { return []; } 
    },
    
    total() { return this.get().reduce((s, i) => s + i.qty, 0); }
  };
}

document.addEventListener('DOMContentLoaded', () => {
  // Mobile nav toggle
  const mobileToggle = document.getElementById('mobile-toggle');
  const navMenu = document.getElementById('nav-menu');
  if (mobileToggle && navMenu) {
    const icon = mobileToggle.querySelector('i');

    function updateToggleIcon() {
      if (navMenu.classList.contains('active')) {
        icon.classList.replace('fa-bars', 'fa-xmark');
      } else {
        icon.classList.replace('fa-xmark', 'fa-bars');
      }
    }

    mobileToggle.addEventListener('click', () => {
      navMenu.classList.toggle('active');
      updateToggleIcon();
    });

    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        if (navMenu.classList.contains('active')) {
          navMenu.classList.remove('active');
          updateToggleIcon();
        }
      });
    });
  }

  // Update badge counts from cart store on page load (index.html)
  function syncBadges() {
    const store = window.CartStore || window.CartStoreBasic;
    if (!store) return;
    const total = store.total();
    document.querySelectorAll(".cart-badge").forEach(badge => {
      badge.textContent = total;
      badge.classList.toggle("hidden-badge", total === 0);
    });
  }
  syncBadges();
  window.addEventListener("cartUpdated", syncBadges);

  // Wire cart icon on index page to open drawer if available
  document.querySelectorAll(".action-icon[aria-label='Cart']").forEach(icon => {
    icon.addEventListener("click", e => {
      // If products.js loaded (has full cart), it handles this
      // Otherwise just prevent default (index page)
      if (typeof openCart === "undefined") {
        e.preventDefault();
        // navigate to products
        window.location.href = "products.html";
      }
    });
  });
});