import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, PackagePlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { STARTER_PANTRY_GROUPS } from "@/lib/starterPantry";

export default function StarterPantryDialog({ open, onOpenChange, familyId, existingNames = [], onAdded }) {
  const { toast } = useToast();
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);

  const inPantry = new Set(existingNames.map((n) => String(n || "").trim().toLowerCase()));

  const groups = STARTER_PANTRY_GROUPS.map((group) => ({
    label: group.label,
    category: group.category,
    items: group.items.map((it) => ({
      ...it,
      key: `${group.label}:${it.name}`,
      inPantry: inPantry.has(it.name.trim().toLowerCase()),
    })),
  })).filter((g) => g.items.some((i) => !i.inPantry));

  const close = () => {
    setSelected([]);
    onOpenChange(false);
  };

  const toggleGroup = (group) => {
    const keys = group.items.filter((i) => !i.inPantry).map((i) => i.key);
    setSelected((prev) =>
      keys.every((k) => prev.includes(k)) ? prev.filter((k) => !keys.includes(k)) : [...new Set([...prev, ...keys])]
    );
  };

  const add = async () => {
    if (!familyId || selected.length === 0) return;
    setSaving(true);
    try {
      const records = [];
      groups.forEach((group) => {
        group.items.forEach((item) => {
          if (!selected.includes(item.key)) return;
          records.push({
            name: item.name,
            category: item.category || group.category,
            quantity: 1,
            unit: item.unit,
            family_id: familyId,
          });
        });
      });
      // Add in batches so a full 25-per-category selection lands in one go.
      for (let i = 0; i < records.length; i += 50) {
        await base44.entities.GroceryItem.bulkCreate(records.slice(i, i + 50));
      }
      toast({ title: `${records.length} item${records.length !== 1 ? "s" : ""} added to your pantry` });
      onAdded();
      close();
    } catch (e) {
      toast({ title: "Could not add items", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(o) : close())}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><PackagePlus className="w-5 h-5" /> Common pantry items</DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto pr-1 -mr-1 space-y-4">
          <p className="text-sm text-muted-foreground">
            Tap the staples you usually keep on hand. Items already in your pantry are skipped.
          </p>
          {groups.map((group) => {
            const selectable = group.items.filter((i) => !i.inPantry);
            if (selectable.length === 0) return null;
            const allSelected = selectable.every((i) => selected.includes(i.key));
            return (
              <div key={group.label} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-sm font-semibold">{group.label}</h3>
                  <button type="button" onClick={() => toggleGroup(group)} className="text-xs text-primary hover:underline min-h-[32px] px-1">
                    {allSelected ? "Clear" : "Select all"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => {
                    const on = selected.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={item.inPantry}
                        onClick={() => setSelected((prev) => (on ? prev.filter((k) => k !== item.key) : [...prev, item.key]))}
                        className={`rounded-full border px-3 py-1.5 text-xs sm:text-sm transition-colors ${
                          item.inPantry
                            ? "border-border text-muted-foreground/60 line-through cursor-not-allowed"
                            : on
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-card text-foreground border-border hover:bg-muted"
                        }`}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={saving}>Cancel</Button>
          <Button onClick={add} disabled={saving || selected.length === 0}>
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Adding…</> : `Add ${selected.length || ""} item${selected.length === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}