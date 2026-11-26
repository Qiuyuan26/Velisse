import NewsletterSubscriber from "../models/NewsletterSubscriber.js";
import { exactKeys, validEmail } from "../utils/validation.js";

export async function subscribe(req, res) {
  const { email } = req.body ?? {};
  const bodyError = exactKeys(req.body, ["email"]);
  if (bodyError || !validEmail(email)) {
    return res.status(400).json({ message: bodyError || "Enter a valid email address." });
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
