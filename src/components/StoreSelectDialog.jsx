import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2, Store } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { GROCERY_STORES } from "@/lib/stores";

export default function StoreSelectDialog({ open, onOpenChange }) {
  const { toast } = useToast();
  const [sending, setSending] = useState("");
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");

  const notify = async (name, url) => {
    if (!name) return;
    setSending(name);
    try {
      const res = await base44.functions.invoke("notifyAtStore", { store_name: name, store_url: url || "" });
      const sent = res?.data?.sent ?? 0;
      const emailed = res?.data?.emailed ?? 0;
      const memberCount = res?.data?.members ?? 0;
      if (sent > 0 || emailed > 0) {
        toast({ title: `Family notified you're shopping at ${name}` });
      } else if (memberCount > 0) {
        toast({
          title: "Added to your family's notifications",
          description: "Phone alerts need the mobile app installed on their phones.",
        });
      } else {
        toast({ title: "No other family members to notify", variant: "destructive" });
      }
      setCustomName("");
      setCustomUrl("");
      onOpenChange(false);
    } catch (e) {
      const msg = e?.response?.data?.error || "Could not notify family";
      toast({ title: msg, variant: "destructive" });
    } finally {
      setSending("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-md flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Store className="w-5 h-5" /> Which store are you shopping at?
          </DialogTitle>
          <DialogDescription>
            Your family gets a push notification on their phones and an email with the store name.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1 -mr-1">
          <div className="grid grid-cols-2 gap-2">
            {GROCERY_STORES.map((store) => (
              <Button
                key={store.name}
                variant="outline"
                className="h-auto min-h-[44px] justify-start py-2 text-sm"
                onClick={() => notify(store.name, store.website)}
                disabled={!!sending}
              >
                {sending === store.name ? (
                  <Loader2 className="w-4 h-4 mr-2 shrink-0 animate-spin" />
                ) : (
                  <Store className="w-4 h-4 mr-2 shrink-0" />
                )}
                <span className="truncate">{store.name}</span>
              </Button>
            ))}
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <Label htmlFor="custom-store">Another store</Label>
            <Input
              id="custom-store"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Store name"
              maxLength={80}
            />
            <Input
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Store website link (optional)"
              inputMode="url"
              maxLength={300}
            />
            <Button
              className="w-full"
              onClick={() => notify(customName.trim(), customUrl.trim())}
              disabled={!customName.trim() || !!sending}
            >
              {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Store className="w-4 h-4 mr-2" />}
              Notify family
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}