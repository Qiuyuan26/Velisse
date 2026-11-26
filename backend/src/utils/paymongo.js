const PAYMONGO_API = "https://api.paymongo.com/v2/checkout_sessions";

export async function createCheckoutSession({ order, method, origin }) {
  const secretKey = process.env.PAYMONGO_SECRET_KEY;
  if (!secretKey || !secretKey.startsWith("sk_test_")) {
    throw new Error("Online checkout is test-mode only. Add a PayMongo test secret key to the backend environment.");
  }
  const response = await fetch(PAYMONGO_API, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      data: {
        attributes: {
          line_items: [{
            name: `Velisse order ${order.id}`,
            amount: Math.round(order.total * 100),
            currency: "PHP",
            quantity: 1,
          }],
          payment_method_types: ["gcash"],
          success_url: `${origin}/?payment=return&order=${order.id}`,
          cancel_url: `${origin}/?payment=cancel&order=${order.id}`,
          reference_number: order.id,
          metadata: { order_id: order.id },
        },
      },
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.errors?.[0]?.detail || "PayMongo could not start checkout.";
    throw new Error(message);
  }
  const session = payload?.data;
  const checkoutUrl = session?.attributes?.checkout_url;
  if (!session?.id || !checkoutUrl || !checkoutUrl.startsWith("https://")) {
    throw new Error("PayMongo returned an invalid checkout session.");
  }
  return { id: session.id, checkoutUrl };
}
