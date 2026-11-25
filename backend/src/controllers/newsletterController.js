import NewsletterSubscriber from "../models/NewsletterSubscriber.js";

export async function subscribe(req, res) {
  const { email } = req.body;
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }

  try {
    await NewsletterSubscriber.create({ email: email.trim().toLowerCase() });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "This email is already subscribed." });
    }
    throw error;
  }
  return res.status(201).json({ message: "Thanks for joining us. Lovely things are on their way." });
}
