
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

export async function onRequestPost({ request, env }) {
  try {
    const product = await request.json();

    if (!product.name || product.price == null || product.price === "") {
      return Response.json({
        success: false,
        message: "نام و قیمت الزامی است"
      }, { status: 400 });
    }

    const sql = "INSERT INTO products (name, description, price, image_url, category, stock) VALUES (?, ?, ?, ?, ?, ?)";

    await env.DB.prepare(sql).bind(
      product.name,
      product.description || "",
      product.price,
      product.image_url || "",
      product.category || "",
      product.stock || 0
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
