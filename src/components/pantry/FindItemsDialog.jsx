import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { detectCategory } from "@/lib/groceryCategories";
import OnlineResultRow from "@/components/pantry/OnlineResultRow";

// Looks grocery products up online and lets the family put a match in the pantry,
// on the shop list, or in both at once.
export default function FindItemsDialog({ open, onOpenChange, familyId, items = [], onAdded }) {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [added, setAdded] = useState({});
  const [busyKey, setBusyKey] = useState(null);

  const keyOf = (p) => `${p.barcode || p.name}|${p.brand || ""}`;

  const search = async (e) => {
    e?.preventDefault();
    const q = query.trim();
    if (q.length < 2) return;
    setSearching(true);
    setResults([]);
    setAdded({});
    try {
      const res = await base44.functions.invoke("searchProducts", { query: q });
      setResults(res?.data?.products || []);
    } catch (err) {
      toast({
        title: "Could not search products",
        description: err?.response?.data?.error || "Try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setSearching(false);
    }
  };

  const add = async (product, target) => {
    const k = keyOf(product);
    setBusyKey(k);
    const toList = target === "list" || target === "both";
    const toPantry = target === "pantry" || target === "both";
    try {
      const match = items.find(
        (i) =>
          (i.name || "").trim().toLowerCase() === product.name.trim().toLowerCase() ||
          (product.barcode && i.barcode && i.barcode.trim() === product.barcode)
      );
      if (match) {
        const patch = {};
        if (toList && !match.on_shopping_list) patch.on_shopping_list = true;
        if (toPantry && match.list_only) patch.list_only = false;
        if (Object.keys(patch).length) await base44.entities.GroceryItem.update(match.id, patch);
      } else {
        await base44.entities.GroceryItem.create({
          family_id: familyId,
          name: product.name,
          brand: product.brand || "",
          barcode: product.barcode || "",
          image_url: product.image_url || "",
          category: product.category || detectCategory(product.name) || "",
          quantity: 1,
          unit: "units",
          on_shopping_list: toList,
          list_only: !toPantry,
        });
      }
      setAdded((a) => ({ ...a, [k]: target }));
      toast({
        title:
          target === "both"
            ? `Added ${product.name} to your pantry and shop list`
            : target === "pantry"
            ? `Added ${product.name} to your pantry`
            : `Added ${product.name} to your shop list`,
      });
      onAdded?.();
    } catch (err) {
      toast({ title: "Could not add the item", variant: "destructive" });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Find items online</DialogTitle>
          <DialogDescription>
            Search grocery products and add them to your pantry, your shop list, or both.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={search} className="flex items-center gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. greek yogurt"
            autoFocus
          />
          <Button type="submit" disabled={searching || query.trim().length < 2} aria-label="Search products">
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          </Button>
        </form>
        <div className="overflow-y-auto -mr-2 pr-2 divide-y divide-border">
          {searching ? (
            <div className="py-10 text-center text-sm text-muted-foreground">Searching products…</div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Search a product name to see matches.
            </div>
          ) : (
            results.map((p) => (
              <OnlineResultRow
                key={keyOf(p)}
                product={p}
                done={added[keyOf(p)]}
                busy={busyKey === keyOf(p)}
                onAdd={(target) => add(p, target)}
              />
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}