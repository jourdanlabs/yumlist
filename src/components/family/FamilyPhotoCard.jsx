import React, { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Camera, Loader2, Trash2, Users } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function FamilyPhotoCard({ family, photoUrl, canManage, onUpdated }) {
  const { toast } = useToast();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !family) return;
    setBusy(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      await base44.entities.Family.update(family.id, { photo_uri: file_uri });
      onUpdated?.();
      window.dispatchEvent(new CustomEvent("app:refresh"));
      toast({ title: "Family photo updated" });
    } catch (err) {
      toast({ title: "Could not save the photo", description: err.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const removePhoto = async () => {
    if (!family) return;
    setBusy(true);
    try {
      await base44.entities.Family.update(family.id, { photo_uri: "" });
      onUpdated?.();
      window.dispatchEvent(new CustomEvent("app:refresh"));
      toast({ title: "Family photo removed" });
    } catch (err) {
      toast({ title: "Could not remove the photo", description: err.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  if (!photoUrl && !canManage) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Camera className="w-4 h-4" /> Family photo
        </CardTitle>
        <CardDescription>
          {canManage
            ? "Add a picture of your family so everyone sees it on the family page."
            : "Only the family creator can change this photo."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <div className="w-24 h-24 rounded-2xl overflow-hidden border border-border bg-muted flex items-center justify-center shrink-0">
          {photoUrl ? (
            <img src={photoUrl} alt={family?.name || "Family"} className="w-full h-full object-cover" />
          ) : (
            <Users className="w-8 h-8 text-muted-foreground" />
          )}
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={upload}
              disabled={busy}
            />
            <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Camera className="w-4 h-4 mr-2" />}
              {photoUrl ? "Change photo" : "Upload photo"}
            </Button>
            {photoUrl && (
              <Button variant="outline" onClick={removePhoto} disabled={busy} className="text-destructive">
                <Trash2 className="w-4 h-4 mr-2" /> Remove
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}