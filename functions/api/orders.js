
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();

    const customerName = String(body.customer_name || "").trim();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const productId = Number(body.product_id);
    const quantity = Number(body.quantity);

    if (!customerName || !phone || !address) {
      return Response.json(
        { success: false, message: "اطلاعات مشتری کامل نیست" },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(productId) ||
      productId < 1 ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      return Response.json(
        { success: false, message: "محصول یا تعداد نامعتبر است" },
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
        customer_name,
        phone,
        address,
        product_id,
        product_name,
        quantity,
        unit_price,
        total_price
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      customerName,
      phone,
      address,
      product.id,
      product.name,
      quantity,
      unitPrice,
      totalPrice
    ).run();

    return Response.json({
      success: true,
      message: "سفارش با موفقیت ثبت شد"
    });

  } catch (error) {
    return Response.json(
      { success: false, message: "خطا در ثبت سفارش" },
      { status: 500 }
    );
  }
}
