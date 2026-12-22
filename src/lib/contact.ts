/** Web3Forms passes messages on to the inbox this key belongs to. The key is meant to be public. */
const FORM = {
  endpoint: "https://api.web3forms.com/submit",
  accessKey: "0068fc13-be30-46fa-a607-3383a7f10086"
};

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
}

/** Resolves only when the service confirms it accepted the message, and throws otherwise. */
export async function deliverMessage(message: ContactMessage) {
  const response = await fetch(FORM.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      access_key: FORM.accessKey,
      subject: `Portfolio message from ${message.name}`,
      ...message
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    throw new Error(result.message || `The form service answered with ${response.status}`);
  }
}
