import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, X, Plus, Check, XCircle, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Label } from "../components/ui/label";
import { useApi } from "../lib/useApi";
import type { MediaDto } from "../lib/api";

export function ReviewQueue() {
  const api = useApi();
  const [items, setItems] = useState<MediaDto[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [newTag, setNewTag] = useState("");
  const [newTrigger, setNewTrigger] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const currentItem = items[currentIndex] ?? null;

  const [formData, setFormData] = useState({
    description: "",
    tags: [] as string[],
    triggers: [] as string[],
  });

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    (async () => {
      try {
        const data = await api.listMedia({ limit: 50 });
        if (!cancelled) {
          setItems(data.filter((m) => m.status === "pending" || m.status === "draft"));
          setCurrentIndex(0);
        }
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load review queue");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  useEffect(() => {
    if (!currentItem) return;
    setFormData({
      description: currentItem.metadata?.description ?? "",
      tags: currentItem.metadata?.tags ?? [],
      triggers: currentItem.metadata?.triggers ?? [],
    });
    setNewTag("");
    setNewTrigger("");
  }, [currentItem?.id]);

  const hasNext = currentIndex < items.length - 1;
  const hasPrev = currentIndex > 0;

  const handleNext = () => {
    if (hasNext) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (hasPrev) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const addTag = () => {
    if (newTag.trim() && !formData.tags.includes(newTag.trim())) {
      setFormData({ ...formData, tags: [...formData.tags, newTag.trim()] });
      setNewTag("");
    }
  };

  const addTrigger = () => {
    if (newTrigger.trim() && !formData.triggers.includes(newTrigger.trim())) {
      setFormData({ ...formData, triggers: [...formData.triggers, newTrigger.trim()] });
      setNewTrigger("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter((tag) => tag !== tagToRemove),
    });
  };

  const removeTrigger = (t: string) => {
    setFormData({
      ...formData,
      triggers: formData.triggers.filter((x) => x !== t),
    });
  };

  const save = async () => {
    if (!currentItem) return;
    setIsSaving(true);
    try {
      await api.updateMedia(currentItem.id, {
        description: formData.description,
        tags: formData.tags,
        triggers: formData.triggers,
      });
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  const decide = async (status: "approved" | "rejected") => {
    if (!currentItem) return;
    setIsSaving(true);
    try {
      await api.updateMedia(currentItem.id, {
        status,
        description: formData.description,
        tags: formData.tags,
        triggers: formData.triggers,
      });
      toast.success(status === "approved" ? "Approved" : "Rejected");
      // remove from list
      setItems((prev) => prev.filter((m) => m.id !== currentItem.id));
      setCurrentIndex((i) => (i > 0 ? i - 1 : 0));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col lg:flex-row overflow-hidden">
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4 }}
        className="flex-1 bg-muted/30 flex items-center justify-center p-3 md:p-4"
      >
        <div className="relative w-full max-w-md">
          <div className="aspect-[4/5] bg-card rounded-xl overflow-hidden border border-border">
            {isLoading ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
            ) : !currentItem ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                No items pending review.
              </div>
            ) : currentItem.type === "video" ? (
              <video src={currentItem.fileUrl} controls className="w-full h-full object-cover" />
            ) : (
              <img src={currentItem.fileUrl} alt={currentItem.id} className="w-full h-full object-cover" />
            )}
          </div>

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-3">
            <button
              onClick={handlePrev}
              disabled={!hasPrev || !currentItem}
              className={`p-2.5 rounded-lg backdrop-blur-lg border transition-all duration-200 ${
                hasPrev
                  ? "bg-card/80 border-border hover:border-primary/50"
                  : "bg-muted/50 border-border/50 opacity-50 cursor-not-allowed"
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="px-3 py-1.5 rounded-lg bg-card/80 backdrop-blur-lg border border-border">
              <span style={{ fontSize: '0.875rem' }}>
                {items.length === 0 ? 0 : currentIndex + 1} / {items.length}
              </span>
            </div>

            <button
              onClick={handleNext}
              disabled={!hasNext || !currentItem}
              className={`p-2.5 rounded-lg backdrop-blur-lg border transition-all duration-200 ${
                hasNext
                  ? "bg-card/80 border-border hover:border-primary/50"
                  : "bg-muted/50 border-border/50 opacity-50 cursor-not-allowed"
              }`}
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full lg:w-[400px] bg-background lg:border-l border-border flex flex-col min-h-0"
      >
        <div className="p-4 border-b border-border">
          <h2 className="mb-1">Review Content</h2>
          <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
            Edit metadata and approve or reject
          </p>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-4">
          <div>
            <Label>Description</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              placeholder="AI-generated description will appear here…"
              className="rounded-xl"
              disabled={!currentItem}
            />
          </div>

          <div>
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-2 mb-3">
              {formData.tags.map((tag) => (
                <motion.span
                  key={tag}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="px-3 py-1.5 bg-primary/10 text-primary rounded-lg flex items-center gap-2 group"
                  style={{ fontSize: '0.875rem', fontWeight: 500 }}
                >
                  {tag}
                  <button
                    onClick={() => removeTag(tag)}
                    className="opacity-60 hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.span>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTag()}
                placeholder="Add tag..."
                className="flex-1 rounded-xl"
                disabled={!currentItem}
              />
              <Button onClick={addTag} variant="outline" className="rounded-xl" disabled={!currentItem}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div>
            <Label>Triggers</Label>
            <div className="flex flex-wrap gap-2 mb-3">
              {formData.triggers.map((t) => (
                <motion.span
                  key={t}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="px-3 py-1.5 bg-accent text-foreground rounded-lg flex items-center gap-2 group"
                  style={{ fontSize: '0.875rem', fontWeight: 500 }}
                >
                  {t}
                  <button onClick={() => removeTrigger(t)} className="opacity-60 hover:opacity-100 transition-opacity">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.span>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newTrigger}
                onChange={(e) => setNewTrigger(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTrigger()}
                placeholder="Add trigger…"
                className="flex-1 rounded-xl"
                disabled={!currentItem}
              />
              <Button onClick={addTrigger} variant="outline" className="rounded-xl" disabled={!currentItem}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-border space-y-3">
          <Button
            className="w-full rounded-xl"
            disabled={!currentItem || isSaving}
            onClick={() => decide("approved")}
          >
            <Check className="w-5 h-5" />
            Approve
          </Button>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 rounded-xl"
              disabled={!currentItem || isSaving}
              onClick={save}
            >
              <Save className="w-5 h-5" />
              Save
            </Button>
            <Button
              variant="destructive"
              className="flex-1 rounded-xl"
              disabled={!currentItem || isSaving}
              onClick={() => decide("rejected")}
            >
              <XCircle className="w-5 h-5" />
              Reject
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
