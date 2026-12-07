import { formatIndianWhatsAppPhone } from '@/lib/whatsapp';

export type WhatsAppCloudResult =
  | { configured: false; sent: false }
  | { configured: true; sent: true; messageId: string | null }
  | { configured: true; sent: false; error: string };

export async function sendWhatsAppCloudMessage(
  toPhone: string,
  text: string
): Promise<WhatsAppCloudResult> {
  const token = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    return { configured: false, sent: false };
  }

  const formattedTo = formatIndianWhatsAppPhone(toPhone);
  if (!formattedTo) {
    return { configured: true, sent: false, error: 'Invalid recipient phone.' };
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: formattedTo,
          type: 'text',
          text: {
            preview_url: false,
            body: text,
          },
        }),
      }
    );

    const json = (await response.json().catch(() => ({}))) as {
      messages?: { id?: string }[];
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        configured: true,
        sent: false,
        error: json.error?.message ?? `Meta API error (${response.status})`,
      };
    }

    return {
      configured: true,
      sent: true,
      messageId: json.messages?.[0]?.id ?? null,
    };
  } catch (err) {
    return {
      configured: true,
      sent: false,
      error: err instanceof Error ? err.message : 'Network error sending message',
    };
  }
}
