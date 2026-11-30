import test from "node:test";
import assert from "node:assert/strict";
import { sendPasswordResetEmail, sendVerificationEmail } from "../src/utils/email.js";

const originalFetch = globalThis.fetch;
const originalEnv = {
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  EMAIL_FROM: process.env.EMAIL_FROM,
  PUBLIC_APP_URL: process.env.PUBLIC_APP_URL,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
};

test("verification email includes an escaped name and frontend verification link", async () => {
  process.env.RESEND_API_KEY = "test-api-key";
  process.env.EMAIL_FROM = "Vellise <no-reply@example.com>";
  process.env.PUBLIC_APP_URL = "https://vellise-storefront.vercel.app/";
  delete process.env.CLIENT_ORIGIN;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200 };
  };

  try {
    await sendVerificationEmail({ email: "buyer@example.com", name: "<Buyer & Co>" }, "a".repeat(64));
    const body = JSON.parse(request.options.body);
    const link = new URL(body.text.match(/https:\/\/\S+/)[0]);

    assert.equal(request.url, "https://api.resend.com/emails");
    assert.equal(request.options.headers.Authorization, "Bearer test-api-key");
    assert.equal(link.origin, "https://vellise-storefront.vercel.app");
    assert.equal(link.searchParams.get("verifyEmail"), "a".repeat(64));
    assert.match(body.html, /&lt;Buyer &amp; Co&gt;/);
    assert.equal(body.to[0], "buyer@example.com");
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("password reset email links to the reset form and rejects provider failures", async () => {
  process.env.RESEND_API_KEY = "test-api-key";
  process.env.EMAIL_FROM = "Vellise <no-reply@example.com>";
  process.env.PUBLIC_APP_URL = "https://vellise-storefront.vercel.app";
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(new URL(body.text.match(/https:\/\/\S+/)[0]).searchParams.get("resetPassword"), "b".repeat(64));
    return { ok: false, status: 422 };
  };

  try {
    await assert.rejects(
      sendPasswordResetEmail({ email: "buyer@example.com", name: "Buyer" }, "b".repeat(64)),
      /email provider rejected the message \(HTTP 422\)/i,
    );
    delete process.env.RESEND_API_KEY;
    await assert.rejects(
      sendPasswordResetEmail({ email: "buyer@example.com", name: "Buyer" }, "b".repeat(64)),
      /email is not configured/i,
    );
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("development mode prints links locally, while production never falls back to logs", async () => {
  const originalInfo = console.info;
  const logged = [];
  process.env.PUBLIC_APP_URL = "http://localhost:5173";
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  delete process.env.VERCEL;
  console.info = (message) => logged.push(message);

  try {
    process.env.NODE_ENV = "development";
    await sendVerificationEmail({ email: "local@example.com", name: "Local user" }, "c".repeat(64));
    assert.equal(logged.length, 1);
    assert.match(logged[0], /http:\/\/localhost:5173\/\?verifyEmail=/);

    process.env.NODE_ENV = "production";
    await assert.rejects(
      sendVerificationEmail({ email: "local@example.com", name: "Local user" }, "d".repeat(64)),
      /email is not configured/i,
    );
    assert.equal(logged.length, 1);

    process.env.NODE_ENV = "development";
    process.env.VERCEL = "1";
    await assert.rejects(
      sendPasswordResetEmail({ email: "local@example.com", name: "Local user" }, "e".repeat(64)),
      /email is not configured/i,
    );
    assert.equal(logged.length, 1);
  } finally {
    console.info = originalInfo;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
