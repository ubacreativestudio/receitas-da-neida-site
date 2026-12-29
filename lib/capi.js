// Ponte CAPI Neida: Wiapy webhook -> Meta Conversions API.
// Dormente por padrão. Só envia com META_CAPI_ENABLED=true (ou test code).
const crypto = require("crypto");
const DATASET_ID = "1205310051935642";
const sha256 = (v) => crypto.createHash("sha256").update(String(v).trim().toLowerCase()).digest("hex");
const digits = (v) => String(v || "").replace(/\D/g, "");
function buildPurchase(payload, now = Date.now()) {
  const p = payload || {}, pay = p.payment || {}, cust = p.customer || {}, tr = p.tracking || {};
  if (pay.status !== "paid" || !pay.id) return null;
  const amount = Number(pay.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const products = Array.isArray(p.products) ? p.products : [];
  const contentIds = products.map(x => x && x.id).filter(Boolean).map(String);
  if (!contentIds.length && p.checkout && p.checkout.id) contentIds.push(String(p.checkout.id));
  const user = {};
  if (cust.email) user.em = [sha256(cust.email)];
  const phone = digits(cust.mobile_phone);
  if (phone) user.ph = [sha256(phone.startsWith("55") ? phone : "55" + phone)];
  const names = String(cust.name || "").trim().split(/\s+/).filter(Boolean);
  if (names[0]) user.fn = [sha256(names[0])];
  if (names.length > 1) user.ln = [sha256(names.slice(1).join(" "))];
  if (cust.id) user.external_id = [sha256(cust.id)];
  if (tr.fbc) user.fbc = String(tr.fbc);
  if (tr.fbp) user.fbp = String(tr.fbp);
  if (tr.ip) user.client_ip_address = String(tr.ip);
  if (tr.useragent) user.client_user_agent = String(tr.useragent);
  return {
    event_name: "Purchase",
    event_time: Math.floor((Date.parse(pay.dt_update || pay.dt_create) || now) / 1000),
    event_id: "wiapy-purchase-" + String(pay.id),
    action_source: "website",
    event_source_url: "https://www.receitasdaneida.com.br/dindinlucrativo/",
    user_data: user,
    custom_data: {
      currency: "BRL",
      value: Math.round(amount) / 100,
      content_ids: contentIds,
      content_type: "product",
      num_items: contentIds.length || 1,
      order_id: String(pay.id),
      ...(tr.utm_source ? { utm_source: String(tr.utm_source) } : {}),
      ...(tr.utm_medium ? { utm_medium: String(tr.utm_medium) } : {}),
      ...(tr.utm_campaign ? { utm_campaign: String(tr.utm_campaign) } : {}),
      ...(tr.utm_content ? { utm_content: String(tr.utm_content) } : {}),
      ...(tr.utm_term ? { utm_term: String(tr.utm_term) } : {})
    }
  };
}
module.exports = { DATASET_ID, buildPurchase, sha256 };
