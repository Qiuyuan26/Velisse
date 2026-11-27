import mongoose from "mongoose";
import PrivateMessage from "../models/PrivateMessage.js";
import User from "../models/User.js";
import { validateOrderMessage } from "../utils/deliveryValidation.js";

async function findPrivateParticipant(userId, actor) {
  if (!mongoose.isValidObjectId(userId)) return { error: "Invalid account id.", status: 400 };
  const participant = await User.findById(userId).select("name role isActive");
  if (!participant || (!participant.isActive && actor.role !== "admin")) return { error: "Account not found.", status: 404 };

  const actorIsAdmin = actor.role === "admin";
  if ((actorIsAdmin && participant.role === "admin") || (!actorIsAdmin && participant.role !== "admin")) {
    return { error: "Private messages are only available between admins and non-admin accounts.", status: 403 };
  }
  return { participant };
}

function messageQuery(userId, participantId) {
  return {
    $or: [
      { sender: userId, recipient: participantId },
      { sender: participantId, recipient: userId },
    ],
  };
}

export async function listPrivateMessageThreads(req, res) {
  const messages = await PrivateMessage.find({
    $or: [{ sender: req.user.id }, { recipient: req.user.id }],
  })
    .sort({ createdAt: -1 })
    .limit(1000)
    .populate("sender", "name role")
    .populate("recipient", "name role")
    .lean();
  const threads = new Map();
  for (const message of messages) {
    const participant = String(message.sender._id) === req.user.id ? message.recipient : message.sender;
    const participantId = String(participant._id);
    if (!threads.has(participantId)) {
      threads.set(participantId, {
        participant: { id: participantId, name: participant.name, role: participant.role },
        lastMessage: {
          body: message.body,
          senderId: String(message.sender._id),
          createdAt: message.createdAt,
        },
      });
    }
  }
  return res.json([...threads.values()]);
}

export async function countUnreadPrivateMessages(req, res) {
  const count = await PrivateMessage.countDocuments({
    recipient: req.user.id,
    readBy: { $ne: req.user.id },
  });
  return res.json({ count });
}

export async function listPrivateMessages(req, res) {
  const result = await findPrivateParticipant(req.params.userId, req.user);
  if (result.error) return res.status(result.status).json({ message: result.error });

  const messages = await PrivateMessage.find(messageQuery(req.user.id, result.participant.id))
    .select("-readBy")
    .populate("sender", "name role")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  if (req.user.role !== "admin" && messages.length === 0) {
    return res.status(404).json({ message: "No private conversation was found." });
  }
  await PrivateMessage.updateMany(
    { ...messageQuery(req.user.id, result.participant.id), sender: { $ne: req.user.id }, readBy: { $ne: req.user.id } },
    { $addToSet: { readBy: req.user.id } },
  );
  return res.json(messages.reverse());
}

export async function sendPrivateMessage(req, res) {
  const result = await findPrivateParticipant(req.params.userId, req.user);
  if (result.error) return res.status(result.status).json({ message: result.error });
  if (!result.participant.isActive) return res.status(409).json({ message: "This account is deactivated; new messages are disabled." });
  const validationError = validateOrderMessage(req.body ?? {});
  if (validationError) return res.status(400).json({ message: validationError });

  if (req.user.role !== "admin") {
    const hasConversation = await PrivateMessage.exists(messageQuery(req.user.id, result.participant.id));
    if (!hasConversation) return res.status(404).json({ message: "No private conversation was found." });
  }

  const message = await PrivateMessage.create({
    sender: req.user.id,
    recipient: result.participant.id,
    body: req.body.body.trim(),
  });
  await message.populate("sender", "name role");
  return res.status(201).json(message);
}
