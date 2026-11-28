export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();

    if (!env.ADMIN_TOKEN || body.token !== env.ADMIN_TOKEN) {
      return Response.json(
        { success: false, message: "رمز مدیریت اشتباه است" },
        { status: 401 }
      );
    }

    return Response.json(
      { success: true, message: "ورود موفق بود" },
      {
        headers: {
          "Set-Cookie": "admin_session=ok; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200",
          "Cache-Control": "no-store"
        }
      }
    );
  } catch {
    return Response.json(
      { success: false, message: "درخواست نامعتبر است" },
      { status: 400 }
    );
  }
}

export async function onRequestGet({ request }) {
  const cookie = request.headers.get("Cookie") || "";
  const success = cookie.split(";").some(
    item => item.trim() === "admin_session=ok"
  );

  return Response.json(
    { success },
    { status: success ? 200 : 401 }
  );
}

export async function onRequestDelete() {
  return new Response(
    JSON.stringify({ success: true }),
    {
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": "admin_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0"
      }
    }
  );
}
