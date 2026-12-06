import webpush from "web-push";
import { ECDH } from "node:crypto";
import type { ReminderPayload } from "./notifications";

export function validPushKeys(keys: { p256dh: string; auth: string }) {
  try {
    const publicKey = Buffer.from(keys.p256dh, "base64url");
    if (publicKey.length !== 65 || publicKey[0] !== 4 || Buffer.from(keys.auth, "base64url").length !== 16) return false;
    ECDH.convertKey(publicKey, "prime256v1");
    return true;
  } catch {
    return false;
  }
}

export function pushConfiguration() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

export async function sendPush(subscription: { endpoint: string; p256dh: string; auth: string }, payload: ReminderPayload) {
  const configuration = pushConfiguration();
  if (!configuration) throw new Error("Web Push is not configured.");
  const { ttl = 7200, urgency = "normal", ...message } = payload;
  await webpush.sendNotification(
    { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
    JSON.stringify(message),
    { vapidDetails: configuration, TTL: ttl, urgency, timeout: 10_000 },
  );
}

export function pushStatus(error: unknown): number | null {
  return error instanceof webpush.WebPushError ? error.statusCode : null;
}
