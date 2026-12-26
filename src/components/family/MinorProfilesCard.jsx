import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Baby, Plus, Trash2 } from "lucide-react";
import { AGE_RANGES, ageRangeLabel } from "@/lib/ageRange";
import { useToast } from "@/components/ui/use-toast";

const MINOR_RANGES = AGE_RANGES.filter((r) => r.value !== "18_plus");

export default function MinorProfilesCard({ familyId }) {
  const { toast } = useToast();
  const [minors, setMinors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [ageRange, setAgeRange] = useState("under_13");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!familyId) return;
    setLoading(true);
    base44.entities.MinorProfile.filter({ family_id: familyId }, { sort: "-created_date", limit: 50 })
      .then((page) => setMinors(page.items))
      .catch(() => setMinors([]))
      .finally(() => setLoading(false));
  }, [familyId]);

  const add = async () => {
    if (!name.trim()) {
      toast({ title: "Enter a name", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const res = await base44.functions.invoke("addMinorProfile", { name: name.trim(), age_range: ageRange });
      setMinors((prev) => [res.data, ...prev]);
      setName("");
      toast({ title: `${res.data.name} added` });
    } catch (e) {
      toast({
        title: "Could not add family member",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (minor) => {
    if (
      !window.confirm(
        `Remove ${minor.name} from your family? Their likes, dislikes, ratings and allergy flags will be deleted too.`
      )
    )
      return;
    try {
      await base44.functions.invoke("deleteMinorProfile", { id: minor.id });
      setMinors((prev) => prev.filter((m) => m.id !== minor.id));
      toast({ title: `${minor.name} removed` });
    } catch (e) {
      toast({
        title: "Could not remove member",
        description: e?.response?.data?.error || e.message,
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base flex items-center gap-2">
          <Baby className="w-4 h-4" /> Kids without an account
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
        <p className="text-sm text-muted-foreground">
          Add the kids in your family so they show up in your family list and exports. They don't need their own login.
        </p>

        {loading ? (
          <div className="flex justify-center py-4">
            <div className="w-6 h-6 border-4 border-muted border-t-primary rounded-full animate-spin" />
          </div>
        ) : minors.length > 0 ? (
          <div className="space-y-2">
            {minors.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 p-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{m.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {ageRangeLabel(m.age_range)}
                    {m.member_number ? ` · ID ${m.member_number}` : ""}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive shrink-0"
                  onClick={() => remove(m)}
                  aria-label={`Remove ${m.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No kids added yet.</p>
        )}

        <div className="space-y-2 pt-1">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Their name"
            aria-label="Child's name"
          />
          <Select value={ageRange} onValueChange={setAgeRange}>
            <SelectTrigger className="h-10 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MINOR_RANGES.map((range) => (
                <SelectItem key={range.value} value={range.value}>
                  {range.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button className="w-full" onClick={add} disabled={busy}>
            <Plus className="w-4 h-4 mr-2" /> Add family member
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}