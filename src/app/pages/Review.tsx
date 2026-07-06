import { motion } from "motion/react";
import { Check, X, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { useApi } from "../lib/useApi";
import type { MediaDto } from "../lib/api";

export function Review() {
  const api = useApi();
  const [media, setMedia] = useState<MediaDto[]>([]);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    (async () => {
      try {
        const data = await api.listMedia({ limit: 100 });
        if (!cancelled) setMedia(data.filter((m) => m.status === "pending" || m.status === "draft"));
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load pending media");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  const updateLocal = (id: string, updates: Partial<MediaDto>) => {
    setMedia((prev) => prev.map((item) => (item.id === id ? { ...item, ...updates } : item)));
  };

  const toggleSelection = (id: string) => {
    const newSelection = new Set(selectedItems);
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedItems(newSelection);
  };

  const pendingCount = media.length;
  const allSelected = pendingCount > 0 && selectedItems.size === pendingCount;

  useEffect(() => {
    // Keep selection in sync when list updates after approve/reject.
    setSelectedItems((prev) => new Set(Array.from(prev).filter((id) => media.some((m) => m.id === id))));
  }, [media]);

  return (
    <div className="p-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex items-center justify-between mb-8"
      >
        <div>
          <h1 className="mb-2">Bulk Review</h1>
          <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
            {pendingCount} items pending review • {selectedItems.size} selected
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <motion.button
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => {
              if (allSelected) {
                setSelectedItems(new Set());
                return;
              }
              setSelectedItems(new Set(media.map((m) => m.id)));
            }}
            disabled={pendingCount === 0}
            className="bg-input text-foreground px-4 py-2.5 rounded-xl hover:bg-accent transition-all duration-200 flex items-center gap-2 border border-border disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="text-sm font-medium">{allSelected ? "Clear All" : "Select All"}</span>
          </motion.button>
          {selectedItems.size > 0 && (
            <div className="flex flex-wrap gap-3">
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={async () => {
                try {
                  const selected = media.filter((m) => selectedItems.has(m.id));
                  await Promise.all(
                    selected.map((item) =>
                      api.updateMedia(item.id, {
                        description: item.metadata?.description,
                        tags: item.metadata?.tags,
                        triggers: item.metadata?.triggers,
                      })
                    )
                  );
                  toast.success(`Saved metadata for ${selected.length} items`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Bulk save failed");
                }
              }}
              className="bg-muted text-foreground px-5 py-2.5 rounded-xl hover:bg-accent transition-all duration-200 flex items-center gap-2 border border-border"
            >
              <Save className="w-5 h-5" />
              Save Selected ({selectedItems.size})
            </motion.button>
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={async () => {
                try {
                  const items = Array.from(selectedItems).map((id) => ({ mediaId: id, action: "reject" as const }));
                  const res = await api.bulkReview(items);
                  const okIds = res.filter((r) => r.ok).map((r) => r.mediaId);
                  setMedia((prev) => prev.filter((m) => !okIds.includes(m.id)));
                  setSelectedItems(new Set());
                  toast.success(`Rejected ${okIds.length} items`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Bulk reject failed");
                }
              }}
              className="bg-destructive/10 text-destructive px-5 py-2.5 rounded-xl hover:bg-destructive/20 transition-all duration-200 flex items-center gap-2 border border-destructive/20"
            >
              <X className="w-5 h-5" />
              Reject Selected ({selectedItems.size})
            </motion.button>
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={async () => {
                try {
                  const items = Array.from(selectedItems).map((id) => ({ mediaId: id, action: "approve" as const }));
                  const res = await api.bulkReview(items);
                  const okIds = res.filter((r) => r.ok).map((r) => r.mediaId);
                  setMedia((prev) => prev.filter((m) => !okIds.includes(m.id)));
                  setSelectedItems(new Set());
                  toast.success(`Approved ${okIds.length} items`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Bulk approve failed");
                }
              }}
              className="bg-success text-white px-5 py-2.5 rounded-xl hover:opacity-90 transition-all duration-200 flex items-center gap-2 shadow-lg shadow-success/20"
            >
              <Check className="w-5 h-5" />
              Approve Selected ({selectedItems.size})
            </motion.button>
            </div>
          )}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Loading…</div>
        ) : (
          media.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.05 }}
              className={`bg-card border-2 rounded-2xl overflow-hidden transition-all duration-200 ${
                selectedItems.has(item.id)
                  ? "border-primary shadow-lg shadow-primary/20"
                  : "border-border hover:border-border/50"
              }`}
            >
              <div className="flex gap-6 p-6">
                <div className="relative flex-shrink-0 group">
                  {item.type === "video" ? (
                    <video src={item.fileUrl} className="w-48 h-48 object-cover rounded-xl" muted playsInline />
                  ) : (
                    <img src={item.fileUrl} alt={item.id} className="w-48 h-48 object-cover rounded-xl" />
                  )}
                  <div
                    onClick={() => toggleSelection(item.id)}
                    className={`absolute inset-0 rounded-xl cursor-pointer transition-all duration-200 flex items-center justify-center ${
                      selectedItems.has(item.id)
                        ? "bg-primary/20 backdrop-blur-sm"
                        : "bg-transparent group-hover:bg-background/50"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center transition-all duration-200 ${
                        selectedItems.has(item.id)
                          ? "bg-primary border-primary"
                          : "bg-background/50 border-border group-hover:border-primary/50"
                      }`}
                    >
                      {selectedItems.has(item.id) && <Check className="w-5 h-5 text-primary-foreground" />}
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-4">
                  <div>
                    <label className="block text-muted-foreground mb-1.5" style={{ fontSize: '0.75rem', fontWeight: 500 }}>
                      DESCRIPTION
                    </label>
                    <Textarea
                      value={item.metadata?.description ?? ""}
                      onChange={(e) =>
                        updateLocal(item.id, {
                          metadata: { ...(item.metadata ?? ({} as any)), description: e.target.value },
                        })
                      }
                      rows={3}
                      className="rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-muted-foreground mb-1.5" style={{ fontSize: '0.75rem', fontWeight: 500 }}>
                      TAGS
                    </label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {(item.metadata?.tags ?? []).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary rounded-lg"
                          style={{ fontSize: '0.75rem', fontWeight: 500 }}
                        >
                          {tag}
                          <button
                            onClick={() => {
                              const next = (item.metadata?.tags ?? []).filter((t) => t !== tag);
                              updateLocal(item.id, { metadata: { ...(item.metadata ?? ({} as any)), tags: next } });
                            }}
                            className="hover:text-primary/70 transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <Input
                      placeholder="Add tag..."
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const next = Array.from(new Set([...(item.metadata?.tags ?? []), e.currentTarget.value.trim()])).filter(Boolean);
                          updateLocal(item.id, { metadata: { ...(item.metadata ?? ({} as any)), tags: next } });
                          e.currentTarget.value = "";
                        }
                      }}
                      className="rounded-lg"
                    />
                  </div>

                  <div className="pt-2 text-xs text-muted-foreground">
                    Select items, then use the bulk action buttons above.
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {pendingCount === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="text-center py-20"
        >
          <div className="w-20 h-20 bg-success/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Check className="w-10 h-10 text-success" />
          </div>
          <h2 className="mb-2">All Caught Up!</h2>
          <p className="text-muted-foreground" style={{ fontSize: '0.875rem' }}>
            No pending items to review
          </p>
        </motion.div>
      )}
    </div>
  );
}
