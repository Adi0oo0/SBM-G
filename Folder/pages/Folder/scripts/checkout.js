// ============================================================
// checkout.js — Logic for Checkout Page (Secure Store)
// ============================================================

const CartStore = {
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
  
  clear() { 
    localStorage.removeItem(this._key); 
  },
  
  subtotal() { 
    return this.get().reduce((sum, i) => sum + i.qty * i.price, 0); 
  }
};

document.addEventListener("DOMContentLoaded", () => {
  renderOrderSummary();
  setupPaymentToggle();
});

function renderOrderSummary() {
  const items = CartStore.get();
  const listContainer = document.getElementById("summary-items-list");
  
  if (items.length === 0) {
    listContainer.innerHTML = `<p style="color:#777; text-align:center; padding: 2rem 0;">Your batch is empty.</p>`;
    document.getElementById("place-order-btn").disabled = true;
    return;
  }

  // Populate Items
  listContainer.innerHTML = items.map(item => `
    <div class="summary-item">
      <div class="summary-item-img">
        <img src="${item.image}" alt="${item.title}">
      </div>
      <div class="summary-item-details">
        <h4 class="summary-item-title">${item.title}</h4>
        <span class="summary-item-meta">Qty: ${item.qty}</span>
      </div>
      <div class="summary-item-price">
        $${(item.price * item.qty).toFixed(2)}
      </div>
    </div>
  `).join("");

  // Calculate Totals
  const subtotal = CartStore.subtotal();
  
  // Calculate Freight based on Subtotal logic (Mock logic)
  const freightRate = 0.05; // 5% freight fee for heavy materials
  const shipping = subtotal > 0 ? (subtotal * freightRate) + 50 : 0; // Base $50 + 5%
  
  // Tax (Mock 8%)
  const taxRate = 0.08;
  const taxes = subtotal * taxRate;
  
  const total = subtotal + shipping + taxes;

  // Update DOM
  document.getElementById("summary-subtotal").innerText = `$${subtotal.toFixed(2)}`;
  document.getElementById("summary-shipping").innerText = `$${shipping.toFixed(2)}`;
  document.getElementById("summary-taxes").innerText = `$${taxes.toFixed(2)}`;
  document.getElementById("summary-total").innerText = `$${total.toFixed(2)}`;
}

function setupPaymentToggle() {
  const options = document.querySelectorAll(".payment-option");
  options.forEach(opt => {
    opt.addEventListener("click", () => {
      options.forEach(o => o.classList.remove("active"));
      opt.classList.add("active");
      const radio = opt.querySelector("input[type='radio']");
      if (radio) radio.checked = true;
    });
  });
}

window.processCheckout = function() {
  const btn = document.getElementById("place-order-btn");
  
  // Visual Loading State
  const origHTML = btn.innerHTML;
  btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Processing...`;
  btn.disabled = true;

  // Simulate network delay
  setTimeout(() => {
    // Clear the cart
    CartStore.clear();
    
    // Show Success Modal
    document.getElementById("success-modal").classList.add("active");
    
    // Restore button just in case
    btn.innerHTML = origHTML;
  }, 1500);
}