
async function createSession(token, timestamp) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(token),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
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

async function verifySession(request, env) {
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

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();

    if (!env.ADMIN_TOKEN || body.token !== env.ADMIN_TOKEN) {
      return Response.json(
        { success: false, message: "رمز مدیریت اشتباه است" },
        { status: 401 }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await createSession(env.ADMIN_TOKEN, timestamp);

    return Response.json(
      { success: true, message: "ورود موفق بود" },
      {
        headers: {
          "Set-Cookie": `admin_session=${timestamp}.${signature}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`,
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

export async function onRequestGet({ request, env }) {
  const success = await verifySession(request, env);

  return Response.json(
    { success },
    {
      status: success ? 200 : 401,
      headers: { "Cache-Control": "no-store" }
    }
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
