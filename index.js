import express from "express";

const app = express();
app.use(express.json());

// In-memory coupon store
let coupons = [];

// Hard-coded demo user for reviewer
const demoUser = {
  email: "hire-me@anshumat.org",
  password: "HireMe@2025!"
};

// Creates Coupon API
app.post("/coupons", (req, res) => {
  const coupon = req.body;

  // Check duplicate
  const exists = coupons.find(c => c.code === coupon.code);
  if (exists) {
    return res.status(400).json({ message: "Coupon code already exists" });
  }

  coupons.push(coupon);
  res.json({ message: "Coupon created", coupon });
});

// List coupons (optional)
app.get("/coupons", (req, res) => {
  res.json(coupons);
});

// Helper: check eligibility
function isEligible(coupon, user, cartValue, categoriesInCart, itemCount) {
  const e = coupon.eligibility || {};

  if (e.allowedUserTiers && !e.allowedUserTiers.includes(user.userTier)) return false;
  if (e.minLifetimeSpend && user.lifetimeSpend < e.minLifetimeSpend) return false;
  if (e.minOrdersPlaced && user.ordersPlaced < e.minOrdersPlaced) return false;
  if (e.firstOrderOnly && user.ordersPlaced > 0) return false;
  if (e.allowedCountries && !e.allowedCountries.includes(user.country)) return false;
  if (e.minCartValue && cartValue < e.minCartValue) return false;

  if (e.applicableCategories) {
    const match = categoriesInCart.some(c => e.applicableCategories.includes(c));
    if (!match) return false;
  }

  if (e.excludedCategories) {
    const conflict = categoriesInCart.some(c => e.excludedCategories.includes(c));
    if (conflict) return false;
  }

  if (e.minItemsCount && itemCount < e.minItemsCount) return false;

  return true;
}

// Best Coupon API
app.post("/best-coupon", (req, res) => {
  const { user, cart } = req.body;

  const cartValue = cart.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const categories = cart.items.map(item => item.category);
  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  let best = null;

  coupons.forEach(coupon => {
    const now = new Date();

    if (new Date(coupon.startDate) > now) return;
    if (new Date(coupon.endDate) < now) return;

    if (!isEligible(coupon, user, cartValue, categories, itemCount)) return;

    // calculate discount
    let discount =
      coupon.discountType === "FLAT"
        ? coupon.discountValue
        : (cartValue * coupon.discountValue) / 100;

    if (coupon.maxDiscountAmount && discount > coupon.maxDiscountAmount) {
      discount = coupon.maxDiscountAmount;
    }

    if (!best || discount > best.discount) {
      best = { coupon, discount };
    }
  });

  res.json(best || null);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Server running on port " + PORT));

