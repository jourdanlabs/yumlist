import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users } from "lucide-react";
import RolePicker from "@/components/family/RolePicker";
import { roleLabel } from "@/lib/familyRoles";
import { toast } from "@/components/ui/use-toast";

export default function FamilyRoleCard() {
  const { user, refresh } = useCurrentUser();
  const [saving, setSaving] = useState(false);
  const mine = user?.family_role || "";

  const save = async (value) => {
    if (value === mine) return;
    setSaving(true);
    try {
      await base44.auth.updateMe({ family_role: value });
      await refresh();
      toast({ title: `You're ${roleLabel(value)}` });
    } catch (err) {
      toast({ title: "Could not save your role", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" /> Family role
        </CardTitle>
        <CardDescription>The title your family sees next to your name. Change it any time.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="max-h-64 overflow-y-auto rounded-lg border border-border p-2">
          <RolePicker value={mine} onChange={save} disabled={saving} />
        </div>
      </CardContent>
    </Card>
  );
}