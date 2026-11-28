
export async function onRequestGet({ env }) {
  const result = await env.DB.prepare(
    "SELECT * FROM products ORDER BY id DESC"
  ).all();

  return Response.json({
    success: true,
    products: result.results
  });
}

export async function onRequestPost({ request, env }) {
  try {
    const product = await request.json();

    if (!product.name || !product.price) {
      return Response.json(
        { success: false, message: "نام و قیمت الزامی است" },
        { status: 400 }
      );
    }

    await env.DB.prepare(`
      INSERT INTO products
      (name, description, price, image_url, category, stock)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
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
    return Response.json(
      {
        success: false,
        message: "خطا در ثبت محصول",
        error: error.message
      },
      { status: 500 }
    );
  }
}
