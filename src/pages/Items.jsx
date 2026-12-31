import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Receipt, ScanLine, Salad, PackagePlus, Globe } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useReactions } from "@/hooks/useReactions";
import { useActingMember } from "@/hooks/useActingMember";
import ActingAsBar from "@/components/ActingAsBar";
import ItemCard from "@/components/ItemCard";
import CategoryGroup from "@/components/pantry/CategoryGroup";
import AddItemDialog from "@/components/AddItemDialog";
import StarterPantryDialog from "@/components/StarterPantryDialog";
import FindItemsDialog from "@/components/pantry/FindItemsDialog";
import ScanReceiptDialog from "@/components/ScanReceiptDialog";
import EditItemDialog from "@/components/EditItemDialog";
import FlagAllergyDialog from "@/components/FlagAllergyDialog";
import { useRecalls } from "@/hooks/useRecalls";
import { useDiets } from "@/hooks/useDiets";
import { dietConflicts } from "@/lib/diets";
import { flagsForItem } from "@/lib/allergenMatch";

export default function Items() {
  const { user } = useCurrentUser();
  const familyId = user?.family_id;
  const { countsFor, votersFor, react, reload: reloadReactions } = useReactions(familyId, "item", user?.id);
  const { minors, actingId, setActingId, actingMember } = useActingMember(familyId, user);
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [addTab, setAddTab] = useState("scan");
  const [starterOpen, setStarterOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [flagging, setFlagging] = useState(null);
  const [allergyFlags, setAllergyFlags] = useState([]);
  const [memberNames, setMemberNames] = useState({});
  const [dietOnly, setDietOnly] = useState(false);
  const { alerts, dismiss } = useRecalls(familyId);
  const { myDiets } = useDiets(familyId, user?.id);

  const openBarcodeScan = () => {
    setAddTab("scan");
    setAddOpen(true);
  };

  const handleAddOpenChange = (o) => {
    setAddOpen(o);
    if (!o) setAddTab("scan");
  };

  const load = async () => {
    if (!familyId) return;
    setLoading(true);
    try {
      // Page through every item so a full pantry is never cut off.
      const all = [];
      let cursor;
      do {
        const page = await base44.entities.GroceryItem.filter({ family_id: familyId }, { sort: "-created_date", limit: 200, cursor });
        all.push(...page.items);
        cursor = page.has_more ? page.next_cursor : null;
      } while (cursor);
      setItems(all);
    } catch (e) {
      toast({ title: "Could not load items", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const loadFlags = async () => {
    if (!familyId) return;
    try {
      const data = await base44.entities.AllergyFlag.filter({ family_id: familyId }, "-created_date");
      setAllergyFlags(Array.isArray(data) ? data : data.items || []);
    } catch (e) {
      // silent
    }
  };

  useEffect(() => { load(); loadFlags(); }, [familyId]);

  // Names for the family accounts, so voters can be listed by name.
  useEffect(() => {
    if (!familyId) return;
    base44.functions
      .invoke("getFamilyMembers")
      .then((res) => {
        const members = res?.data?.members || [];
        setMemberNames(
          members.reduce((acc, m) => {
            acc[m.id] = m.display_name || m.full_name || "Family member";
            return acc;
          }, {})
        );
      })
      .catch(() => setMemberNames({}));
  }, [familyId]);

  useEffect(() => {
    const handler = () => load();
    window.addEventListener("app:refresh", handler);
    return () => window.removeEventListener("app:refresh", handler);
  }, [familyId]);

  const handleDelete = async (item) => {
    const prevItems = items;
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    try {
      await base44.entities.GroceryItem.delete(item.id);
      toast({ title: "Item removed" });
    } catch (e) {
      setItems(prevItems);
      toast({ title: "Could not delete", variant: "destructive" });
    }
  };

  const addToShoppingList = async (item) => {
    const prevItems = items;
    setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, on_shopping_list: true } : i));
    try {
      await base44.entities.GroceryItem.update(item.id, { on_shopping_list: true });
      toast({ title: "Added to your shopping list" });
    } catch (e) {
      setItems(prevItems);
      toast({ title: "Could not add to shopping list", variant: "destructive" });
    }
  };

  const recallByName = alerts.reduce((acc, a) => {
    const key = (a.item_name || "").toLowerCase().trim();
    if (key && !acc[key]) acc[key] = a;
    return acc;
  }, {});

  const flagsByName = allergyFlags.reduce((acc, f) => {
    const key = (f.item_name || "").toLowerCase();
    if (!acc[key]) acc[key] = f;
    return acc;
  }, {});

  const filtered = items
    .filter((i) => !i.recipe_title && !i.list_only)
    .filter((i) => !dietOnly || dietConflicts(myDiets, i.name, i.brand, i.category).length === 0)
    .filter((i) => {
      const q = query.toLowerCase();
      if (!q) return true;
      return (i.name || "").toLowerCase().includes(q) || (i.brand || "").toLowerCase().includes(q) || (i.category || "").toLowerCase().includes(q);
    });

  const grouped = filtered.reduce((acc, item) => {
    const cat = item.category || "Uncategorized";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {});
  const categories = Object.keys(grouped).sort((a, b) => {
    if (a === "Uncategorized") return 1;
    if (b === "Uncategorized") return -1;
    return a.localeCompare(b);
  });

  return (
    <div className="space-y-6">
      <div className="space-y-3 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-semibold">Pantry</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Grocery items your family has added.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:flex-shrink-0">
          <Button variant="outline" onClick={openBarcodeScan} className="px-2 bg-orange-600 text-white border-orange-600 hover:bg-orange-700 hover:text-white">
            <ScanLine className="w-4 h-4" />
            <span className="ml-1 hidden sm:inline">Scan barcode</span>
            <span className="ml-1 text-xs sm:hidden">Scan</span>
          </Button>
          <Button variant="outline" onClick={() => setReceiptOpen(true)} className="px-2 bg-orange-600 text-white border-orange-600 hover:bg-orange-700 hover:text-white">
            <Receipt className="w-4 h-4" />
            <span className="ml-1 hidden sm:inline">Scan receipt</span>
            <span className="ml-1 text-xs sm:hidden">Receipt</span>
          </Button>
          <Button variant="outline" onClick={() => setStarterOpen(true)} className="px-2 bg-orange-600 text-white border-orange-600 hover:bg-orange-700 hover:text-white">
            <PackagePlus className="w-4 h-4" />
            <span className="ml-1 hidden sm:inline">Common items</span>
            <span className="ml-1 text-xs sm:hidden">Common</span>
          </Button>
          <Button variant="outline" onClick={() => setFindOpen(true)} className="px-2 bg-orange-600 text-white border-orange-600 hover:bg-orange-700 hover:text-white">
            <Globe className="w-4 h-4" />
            <span className="ml-1 hidden sm:inline">Find online</span>
            <span className="ml-1 text-xs sm:hidden">Online</span>
          </Button>
          <Button onClick={() => setAddOpen(true)} className="col-span-2 sm:col-auto">
            <Plus className="w-4 h-4 mr-1" /> Add item
          </Button>
        </div>
      </div>

      <div className="relative rounded-lg border border-border bg-card p-2">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search items…" className="pl-9 bg-card border-0 shadow-none focus-visible:ring-0" />
      </div>

      <ActingAsBar minors={minors} actingId={actingId} onChange={setActingId} />

      {myDiets.length > 0 && (
        <button
          type="button"
          onClick={() => setDietOnly((v) => !v)}
          className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1.5 text-xs sm:text-sm transition-colors min-h-[44px] ${
            dietOnly
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card text-muted-foreground border-border hover:text-foreground"
          }`}
        >
          <Salad className="w-4 h-4" />
          {dietOnly ? "Showing items that fit my diets" : "Only items that fit my diets"}
        </button>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-border rounded-2xl">
          <p className="text-muted-foreground">{query ? "No items match your search." : "Your pantry is empty. Add your first item."}</p>
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {categories.map((cat) => (
            <CategoryGroup
              key={`${cat}-${query ? "search" : "browse"}`}
              title={cat}
              count={grouped[cat].length}
              defaultOpen={!!query}
            >
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                {grouped[cat].map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    counts={countsFor(item.id, actingMember)}
                    voters={votersFor(item.id).map((v) => ({
                      reaction: v.reaction,
                      name: v.name || memberNames[v.created_by_id] || "Family member",
                    }))}
                    onReact={(r) => react(item.id, r, actingMember)}
                    onAddToList={addToShoppingList}
                    onDelete={() => handleDelete(item)}
                    onEdit={(it) => setEditing(it)}
                    allergyFlag={flagsByName[(item.name || "").toLowerCase()]}
                    recall={recallByName[(item.name || "").toLowerCase().trim()]}
                    onDismissRecall={dismiss}
                    onFlag={(it) => setFlagging(it)}
                    dietConflicts={dietConflicts(myDiets, item.name, item.brand, item.category).map((d) => d.name)}
                  />
                ))}
              </div>
            </CategoryGroup>
          ))}
        </div>
      )}

      <AddItemDialog
        open={addOpen}
        onOpenChange={handleAddOpenChange}
        familyId={familyId}
        initialTab={addTab}
        onAdded={() => { load(); reloadReactions(); }}
      />
      <StarterPantryDialog
        open={starterOpen}
        onOpenChange={setStarterOpen}
        familyId={familyId}
        existingNames={items.map((i) => i.name)}
        onAdded={() => { load(); reloadReactions(); }}
      />
      <FindItemsDialog
        open={findOpen}
        onOpenChange={setFindOpen}
        familyId={familyId}
        items={items}
        onAdded={() => { load(); reloadReactions(); }}
      />
      <ScanReceiptDialog
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        familyId={familyId}
        onImported={() => { load(); reloadReactions(); }}
      />
      <EditItemDialog
        open={!!editing}
        onOpenChange={(o) => { if (!o) setEditing(null); }}
        item={editing}
        onSaved={() => { load(); reloadReactions(); }}
      />
      <FlagAllergyDialog
        open={!!flagging}
        onOpenChange={(o) => { if (!o) setFlagging(null); }}
        itemName={flagging?.name}
        familyId={familyId}
        defaultMemberName={actingMember?.id ? actingMember.name : ""}
        existingFlags={flagsForItem(allergyFlags, flagging?.name)}
        onFlagged={() => loadFlags()}
        onFlagRemoved={() => loadFlags()}
      />
    </div>
  );
}