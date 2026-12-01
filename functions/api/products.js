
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

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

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

    const value = item.trim().slice("admin_session=".length);
    const parts = value.split(".");

    if (parts.length !== 2) return false;

    const timestamp = Number(parts[0]);
    const now = Math.floor(Date.now() / 1000);

    if (
      !Number.isInteger(timestamp) ||
      timestamp > now + 60 ||
      now - timestamp > 43200
    ) return false;

    const expected = await createSession(env.ADMIN_TOKEN, timestamp);

    return parts[1] === expected;
  } catch {
    return false;
  }
}

// دریافت محصولات
export async function onRequestGet({ env }) {
  try {
    const result = await env.DB.prepare(
      "SELECT * FROM products ORDER BY id DESC"
    ).all();

    return Response.json({
      success: true,
      products: result.results
    });

  } catch (error) {
    return Response.json({
      success: false,
      message: "خطا در دریافت محصولات",
      error: error.message
    }, { status: 500 });
  }
}

// ثبت محصول جدید
export async function onRequestPost({ request, env }) {
  if (!await isAdmin(request, env)) {
    return Response.json({
      success: false,
      message: "دسترسی غیرمجاز"
    }, { status: 401 });
  }

  try {
    const product = await request.json();

    if (!product.name || product.price == null || product.price === "") {
      return Response.json({
        success: false,
        message: "نام و قیمت الزامی است"
      }, { status: 400 });
    }

    const sql = `
      INSERT INTO products
      (name, description, price, image_url, category, stock, colors, bag_size)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await env.DB.prepare(sql).bind(
      product.name,
      product.description || "",
      product.price,
      product.image_url || "",
      product.category || "",
      product.stock || 0,
      product.colors || "",
      product.bag_size || ""
    ).run();

    return Response.json({
      success: true,
      message: "محصول ثبت شد"
    });

  } catch (error) {
    return Response.json({
      success: false,
      message: "خطا در ثبت محصول",
      error: error.message
    }, { status: 500 });
  }
}

// حذف محصول
export async function onRequestDelete({ request, env }) {
  if (!await isAdmin(request, env)) {
    return Response.json({
      success: false,
      message: "دسترسی غیرمجاز"
    }, { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const id = Number(url.searchParams.get("id"));

    if (!Number.isSafeInteger(id) || id <= 0) {
      return Response.json({
        success: false,
        message: "شناسه محصول نامعتبر است"
      }, { status: 400 });
    }

    const result = await env.DB.prepare(
      "DELETE FROM products WHERE id = ?"
    ).bind(id).run();

    if (!result.meta || result.meta.changes === 0) {
      return Response.json({
        success: false,
        message: "محصول موردنظر پیدا نشد"
      }, { status: 404 });
    }

    return Response.json({
      success: true,
      message: "محصول با موفقیت حذف شد"
    });

  } catch (error) {
    return Response.json({
      success: false,
      message: "خطا در حذف محصول",
      error: error.message
    }, { status: 500 });
  }
}
