import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export default function DeleteAccountRequestForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      const message = [`Account deletion request for ${email}.`, note.trim()].filter(Boolean).join("\n\n");
      const res = await base44.functions.invoke("submitSupportRequest", {
        name,
        email,
        topic: "account",
        message,
      });
      if (res.data?.error) throw new Error(res.data.error);
      setSent(true);
      setNote("");
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Could not send your request");
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm text-center space-y-3">
        <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" />
        <h3 className="font-heading text-lg font-semibold text-foreground">Request received</h3>
        <p className="text-sm text-muted-foreground">
          We'll email {email || "you"} once the account is removed.
        </p>
        <Button variant="outline" onClick={() => setSent(false)}>
          Send another request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="delete-name">Your name</Label>
          <Input
            id="delete-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={80}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="delete-email">Email on the account</Label>
          <Input
            id="delete-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            maxLength={120}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="delete-note">Anything we should know? (optional)</Label>
        <Textarea
          id="delete-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="For example: I no longer have access to this email."
          rows={4}
          maxLength={1500}
        />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" disabled={sending}>
        {sending ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...
          </>
        ) : (
          <>
            <Send className="w-4 h-4 mr-2" /> Request deletion
          </>
        )}
      </Button>
    </form>
  );
}