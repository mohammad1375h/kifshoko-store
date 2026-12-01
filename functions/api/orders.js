
async function createSession(token, timestamp) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(token),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(String(timestamp))
  );

  const bytes = new Uint8Array(signature);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function isAdmin(request, env) {
  try {
    if (!env.ADMIN_TOKEN) return false;

    const cookie = request.headers.get("Cookie") || "";
    const item = cookie.split(";").find(
      value => value.trim().startsWith("admin_session=")
    );

    if (!item) return false;

    const parts = item.trim()
      .slice("admin_session=".length).split(".");

    if (parts.length !== 2) return false;

    const timestamp = Number(parts[0]);
    const now = Math.floor(Date.now() / 1000);

    if (
      !Number.isInteger(timestamp) ||
      timestamp > now + 60 ||
      now - timestamp > 43200
    ) return false;

    return parts[1] === await createSession(env.ADMIN_TOKEN, timestamp);
  } catch {
    return false;
  }
}

// دریافت سفارش‌ها فقط برای مدیر
export async function onRequestGet({ request, env }) {
  if (!await isAdmin(request, env)) {
    return Response.json(
      { success: false, message: "دسترسی غیرمجاز" },
      { status: 401 }
    );
  }

  try {
    const result = await env.DB.prepare(
      "SELECT * FROM orders ORDER BY id DESC"
    ).all();

    return Response.json(
      { success: true, orders: result.results || [] },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { success: false, message: "خطا در دریافت سفارش‌ها" },
      { status: 500 }
    );
  }
}

// ثبت سفارش مشتری
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();

    const customerName = String(body.customer_name || "").trim();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const productId = Number(body.product_id);
    const quantity = Number(body.quantity);
    const shippingMethod = String(body.shipping_method || "").trim();

    const allowedShippingMethods = [
      "پیک",
      "پست پیشتاز",
      "تیپاکس"
    ];

    if (
      !customerName || customerName.length > 100 ||
      !phone || phone.length > 30 ||
      !address || address.length > 1000
    ) {
      return Response.json(
        { success: false, message: "اطلاعات مشتری نامعتبر است" },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(productId) || productId < 1 ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > 20
    ) {
      return Response.json(
        { success: false, message: "محصول یا تعداد نامعتبر است" },
        { status: 400 }
      );
    }

    if (!allowedShippingMethods.includes(shippingMethod)) {
      return Response.json(
        { success: false, message: "روش ارسال را انتخاب کنید" },
        { status: 400 }
      );
    }

    const product = await env.DB.prepare(
      "SELECT id, name, price FROM products WHERE id = ?"
    ).bind(productId).first();

    if (!product) {
      return Response.json(
        { success: false, message: "محصول پیدا نشد" },
        { status: 404 }
      );
    }

    const unitPrice = Number(product.price);
    const totalPrice = unitPrice * quantity;

    await env.DB.prepare(`
      INSERT INTO orders (
        customer_name, phone, address, product_id,
        product_name, quantity, unit_price, total_price,
        shipping_method
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      customerName, phone, address, product.id,
      product.name, quantity, unitPrice, totalPrice,
      shippingMethod
    ).run();

    return Response.json({
      success: true,
      message: "سفارش با موفقیت ثبت شد"
    });

  } catch {
    return Response.json(
      { success: false, message: "خطا در ثبت سفارش" },
      { status: 500 }
    );
  }
}

// تغییر وضعیت سفارش
export async function onRequestPatch({ request, env }) {
  if (!await isAdmin(request, env)) {
    return Response.json(
      { success: false, message: "دسترسی غیرمجاز" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const status = String(body.status || "");

    const allowedStatuses = [
      "جدید",
      "تأیید شده",
      "در حال آماده‌سازی",
      "آماده ارسال",
      "ارسال شده",
      "لغو شده"
    ];

    if (
      !Number.isInteger(id) ||
      id < 1 ||
      !allowedStatuses.includes(status)
    ) {
      return Response.json(
        { success: false, message: "اطلاعات نامعتبر است" },
        { status: 400 }
      );
    }

    const result = await env.DB.prepare(
      "UPDATE orders SET status = ? WHERE id = ?"
    ).bind(status, id).run();

    if (!result.meta.changes) {
      return Response.json(
        { success: false, message: "سفارش پیدا نشد" },
        { status: 404 }
      );
    }

    return Response.json({
      success: true,
      message: "وضعیت سفارش تغییر کرد"
    });

  } catch {
    return Response.json(
      { success: false, message: "خطا در تغییر وضعیت سفارش" },
      { status: 500 }
    );
  }
}
