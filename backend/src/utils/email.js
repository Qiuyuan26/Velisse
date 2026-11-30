function getPublicAppUrl(params) {
  const configuredOrigin = process.env.PUBLIC_APP_URL || process.env.CLIENT_ORIGIN?.split(",")[0]?.trim();
  if (!configuredOrigin) throw new Error("Set PUBLIC_APP_URL to the deployed storefront origin.");

  let url;
  try {
    url = new URL(configuredOrigin);
  } catch {
    throw new Error("PUBLIC_APP_URL must be a valid HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("PUBLIC_APP_URL must use HTTP or HTTPS.");
  }
  url.search = "";
  url.hash = "";
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}

async function sendEmail({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    if (process.env.NODE_ENV === "development" && process.env.VERCEL !== "1") {
      const link = text.match(/https?:\/\/\S+/)?.[0];
      if (!link) throw new Error("Development email message is missing its action link.");
      console.info(`[development email] ${subject} for ${to}: ${link}`);
      return;
    }
    throw new Error("Email is not configured. Set RESEND_API_KEY and EMAIL_FROM in the backend environment.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, text, html }),
  });
  if (!response.ok) {
    throw new Error(`The email provider rejected the message (HTTP ${response.status}).`);
  }
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export async function sendVerificationEmail(user, token) {
  const link = getPublicAppUrl({ verifyEmail: token });
  const name = escapeHtml(user.name);
  await sendEmail({
    to: user.email,
    subject: "Verify your Vellise email",
    text: `Hi ${user.name}, verify your Vellise email within 24 hours: ${link}`,
    html: `<p>Hi ${name},</p><p>Please verify your Vellise email address to activate your account.</p><p><a href="${link}">Verify my email</a></p><p>This link expires in 24 hours. If you did not create an account, you can ignore this email.</p>`,
  });
}

export async function sendPasswordResetEmail(user, token) {
  const link = getPublicAppUrl({ resetPassword: token });
  const name = escapeHtml(user.name);
  await sendEmail({
    to: user.email,
    subject: "Reset your Vellise password",
    text: `Hi ${user.name}, reset your Vellise password within 30 minutes: ${link}`,
    html: `<p>Hi ${name},</p><p>We received a request to reset your Vellise password.</p><p><a href="${link}">Choose a new password</a></p><p>This link expires in 30 minutes and can only be used once. If you did not request a reset, you can ignore this email.</p>`,
  });
}
