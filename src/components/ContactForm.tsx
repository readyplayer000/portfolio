import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import { deliverMessage } from "@/lib/contact";

type Status = "idle" | "sending" | "sent" | "failed";

const REPLY: Record<Status, string> = {
  idle: "",
  sending: "",
  sent: "SIGNAL RECEIVED. I WILL REPLY BY EMAIL.",
  failed: "THAT DID NOT GO THROUGH, SO YOUR MESSAGE IS STILL HERE. TRY AGAIN, OR USE THE EMAIL ABOVE."
};

export default function ContactForm() {
  const [status, setStatus] = React.useState<Status>("idle");

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const field = (name: string) => String(new FormData(form).get(name) ?? "").trim();
    // Only bots fill in the field that people cannot see.
    if (field("website")) return;

    setStatus("sending");
    try {
      await deliverMessage({ name: field("name"), email: field("email"), message: field("message") });
      form.reset();
      setStatus("sent");
      document.dispatchEvent(new Event("message-sent"));
    } catch {
      setStatus("failed");
    }
  };

  return (
    <form className="contact-form" onSubmit={send}>
      <label>
        <span>YOUR NAME</span>
        <input name="name" autoComplete="name" required maxLength={100} />
      </label>
      <label>
        <span>YOUR EMAIL</span>
        <input name="email" type="email" autoComplete="email" required maxLength={200} />
      </label>
      <label className="contact-form-message">
        <span>THE MESSAGE</span>
        <textarea name="message" rows={1} required maxLength={4000} />
      </label>
      <input className="contact-form-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="contact-form-send">
        <button type="submit" disabled={status === "sending"} data-magnet>
          {status === "sending" ? "SENDING" : "SEND MESSAGE"} <ArrowUpRight size={15} />
        </button>
        <p role="status">{REPLY[status]}</p>
      </div>
    </form>
  );
}
