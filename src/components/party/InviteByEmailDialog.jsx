import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Mail, Send } from "lucide-react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function InviteByEmailDialog({ open, onOpenChange, event, link }) {
  const [emails, setEmails] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (open) { setResult(null); setSending(false); }
  }, [open]);

  const valid = emails
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter((e) => EMAIL_RE.test(e));

  const send = async () => {
    if (valid.length === 0) return;
    setSending(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke("sendPartyInvites", {
        event_id: event.id,
        emails: valid,
        app_url: window.location.origin,
      });
      const data = res.data || {};
      setResult({ sent: data.sent || 0, failed: data.failed || 0, skipped: data.skipped || 0 });
    } catch (err) {
      setResult({ error: true });
    } finally {
      setSending(false);
    }
  };

  const openMailApp = () => {
    const subject = `You're invited: ${event.name}`;
    const body = `Add your food preferences for ${event.name}: ${link}`;
    window.location.href = `mailto:${valid.join(",")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-4 h-4" /> Request by email
          </DialogTitle>
          <DialogDescription>
            Guests get a link to add their preferences, no account needed. We email YumList members
            directly; for anyone else, send it from your own email app below.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="guest-emails">Guest emails</Label>
            <Textarea
              id="guest-emails"
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder="alex@example.com, sam@example.com"
              rows={2}
            />
            <p className="text-xs text-muted-foreground">
              Separate addresses with a comma.
            </p>
          </div>

          {result && !result.error && (
            <p className="text-sm text-muted-foreground">
              {result.sent > 0 ? `Sent to ${result.sent} guest${result.sent === 1 ? "" : "s"}. ` : ""}
              {result.failed > 0
                ? `${result.failed} could not be delivered — send those from your own email app below. `
                : ""}
              {result.skipped > 0
                ? `${result.skipped} ${result.skipped === 1 ? "address isn't" : "addresses aren't"} on YumList, so ${result.skipped === 1 ? "it was" : "they were"} not emailed — send those from your own email app below.`
                : ""}
            </p>
          )}
          {result && result.error && (
            <p className="text-sm text-destructive">Could not send right now. Use your email app instead.</p>
          )}

          <div className="grid gap-2">
            <Button onClick={send} disabled={sending || valid.length === 0}>
              <Send className="w-4 h-4 mr-2" />
              {sending ? "Sending…" : `Send ${valid.length > 0 ? `${valid.length} ` : ""}invite${valid.length === 1 ? "" : "s"}`}
            </Button>
            <Button variant="outline" onClick={openMailApp} disabled={valid.length === 0}>
              Open in my email app
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}