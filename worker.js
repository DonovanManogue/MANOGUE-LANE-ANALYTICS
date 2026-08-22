const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=UTF-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });

function clean(value, max = 4000) {
  return String(value ?? "").trim().slice(0, max);
}

function escapeHtml(value) {
  return clean(value, 10000)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function verifyTurnstile(token, secret, ip) {
  if (!secret) return true; // Allows launch before Turnstile is configured.
  if (!token) return false;

  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);

  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body: form }
  );
  const result = await response.json();
  return result.success === true;
}

async function handleContact(request, env) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return json({ error: "Invalid request" }, 415);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  // Honeypot. Bots commonly fill hidden fields.
  if (clean(body.website, 200)) {
    return json({ ok: true });
  }

  const name = clean(body.name, 120);
  const email = clean(body.email, 254).toLowerCase();
  const company = clean(body.company, 160);
  const phone = clean(body.phone, 60);
  const service = clean(body.service, 180);
  const message = clean(body.message, 5000);
  const turnstileToken = clean(body.turnstileToken, 3000);

  if (!name || !validEmail(email) || !service || !message) {
    return json({ error: "Please complete all required fields." }, 400);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "";
  const turnstileOk = await verifyTurnstile(
    turnstileToken,
    env.TURNSTILE_SECRET_KEY,
    ip
  );

  if (!turnstileOk) {
    return json({ error: "Verification failed. Please try again." }, 403);
  }

  if (!env.RESEND_API_KEY || !env.CONTACT_TO || !env.CONTACT_FROM) {
    console.error("Missing RESEND_API_KEY, CONTACT_TO, or CONTACT_FROM");
    return json({ error: "Contact service is not configured." }, 503);
  }

  const subject = `Website inquiry: ${service} — ${name}`;
  const safe = {
    name: escapeHtml(name),
    email: escapeHtml(email),
    company: escapeHtml(company || "Not provided"),
    phone: escapeHtml(phone || "Not provided"),
    service: escapeHtml(service),
    message: escapeHtml(message).replaceAll("\n", "<br>")
  };

  const emailHtml = `
    <div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#10233c">
      <div style="background:#00142c;color:#fff;padding:22px 26px">
        <h2 style="margin:0;font-family:Georgia,serif">New Manogue & Lane Website Inquiry</h2>
      </div>
      <div style="padding:24px 26px;border:1px solid #d9e2ee;border-top:0">
        <p><strong>Name:</strong> ${safe.name}</p>
        <p><strong>Email:</strong> <a href="mailto:${safe.email}">${safe.email}</a></p>
        <p><strong>Company:</strong> ${safe.company}</p>
        <p><strong>Phone:</strong> ${safe.phone}</p>
        <p><strong>Service:</strong> ${safe.service}</p>
        <hr style="border:0;border-top:1px solid #d9e2ee;margin:22px 0">
        <p><strong>Message:</strong></p>
        <p>${safe.message}</p>
      </div>
    </div>`;

  const resendResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: env.CONTACT_FROM,
      to: [env.CONTACT_TO],
      reply_to: email,
      subject,
      html: emailHtml
    })
  });

  if (!resendResponse.ok) {
    const details = await resendResponse.text();
    console.error("Resend error:", details);
    return json({ error: "Unable to deliver your message right now." }, 502);
  }

  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/contact") {
      return handleContact(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};
