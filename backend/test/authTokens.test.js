import test from "node:test";
import assert from "node:assert/strict";
import { createAuthToken, hashAuthToken, wasRecentlySent } from "../src/utils/authTokens.js";

test("auth tokens are random, URL-safe, and stored as one-way hashes", () => {
  const first = createAuthToken();
  const second = createAuthToken();

  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
  assert.match(hashAuthToken(first), /^[a-f0-9]{64}$/);
  assert.notEqual(hashAuthToken(first), first);
  assert.equal(hashAuthToken(first), hashAuthToken(first));
});

test("email token resend cooldown only applies to recent timestamps", () => {
  const now = Date.now();

  assert.equal(wasRecentlySent(new Date(now - 30_000), now), true);
  assert.equal(wasRecentlySent(new Date(now - 60_000), now), false);
  assert.equal(wasRecentlySent(null, now), false);
  assert.equal(wasRecentlySent(new Date(Number.NaN), now), false);
});
