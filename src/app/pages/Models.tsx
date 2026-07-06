import { motion, AnimatePresence } from "motion/react";
import { Plus, Search, Edit2, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { useApi } from "../lib/useApi";
import type { ModelDto } from "../lib/api";

export function Models() {
  const api = useApi();
  const [models, setModels] = useState<ModelDto[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<ModelDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [formData, setFormData] = useState({ stageName: "", name: "", tags: "" });
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [profileImagePreview, setProfileImagePreview] = useState<string>("");

  const filteredModels = useMemo(() => models, [models]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const t = setTimeout(async () => {
      try {
        const data = await api.listModels({ search: searchQuery.trim() || undefined });
        if (!cancelled) setModels(data);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load models");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [api, searchQuery]);

  const openAddModal = () => {
    setEditingModel(null);
    setFormData({ stageName: "", name: "", tags: "" });
    setProfileImageFile(null);
    setProfileImagePreview("");
    setIsModalOpen(true);
  };

  const openEditModal = (model: ModelDto) => {
    setEditingModel(model);
    setFormData({
      stageName: model.stageName,
      name: model.name,
      tags: (model.tags ?? []).join(", "),
    });
    setProfileImageFile(null);
    setProfileImagePreview(model.profileImageUrl ?? "");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingModel(null);
    setFormData({ stageName: "", name: "", tags: "" });
    setProfileImageFile(null);
    setProfileImagePreview("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const tags = formData.tags
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (editingModel) {
        await api.updateModel(editingModel.id, {
          name: formData.name,
          stageName: formData.stageName,
          tags,
          profileImage: profileImageFile,
        });
        toast.success("Model updated");
      } else {
        await api.createModel({
          name: formData.name,
          stageName: formData.stageName,
          tags,
          profileImage: profileImageFile,
        });
        toast.success("Model created");
      }
      const data = await api.listModels({ search: searchQuery.trim() || undefined });
      setModels(data);
      closeModal();
    } catch (e2) {
      toast.error(e2 instanceof Error ? e2.message : "Failed to save model");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this model?")) return;
    try {
      await api.deleteModel(id);
      setModels((prev) => prev.filter((m) => m.id !== id));
      toast.success("Model deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete model");
    }
  };

  return (
    <div className="p-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex items-center justify-between mb-8"
      >
        <div>
          <h1 className="mb-2">Models</h1>
          <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
            Manage model profiles and content
          </p>
        </div>
        <Button onClick={openAddModal} className="gap-2 rounded-xl">
          <Plus className="w-5 h-5" />
          Add Model
        </Button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="relative mb-6"
      >
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
        <Input
          placeholder="Search models..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-12 h-11 rounded-xl"
        />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="bg-card border border-border rounded-2xl overflow-hidden"
      >
        <div className="grid grid-cols-[1fr_1fr_120px_120px_120px] gap-4 px-6 py-4 border-b border-border bg-muted/30">
          <div className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 500 }}>Stage Name</div>
          <div className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 500 }}>Name</div>
          <div className="text-muted-foreground text-right" style={{ fontSize: '0.875rem', fontWeight: 500 }}>Media Count</div>
          <div className="text-muted-foreground text-right" style={{ fontSize: '0.875rem', fontWeight: 500 }}>Tags</div>
          <div className="text-muted-foreground text-right" style={{ fontSize: '0.875rem', fontWeight: 500 }}>Actions</div>
        </div>

        <div className="divide-y divide-border">
          {isLoading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading models…</div>
          ) : filteredModels.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">No models found.</div>
          ) : (
            filteredModels.map((model, index) => (
            <motion.div
              key={model.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.3 + index * 0.03 }}
              className="grid grid-cols-[1fr_1fr_120px_120px_120px] gap-4 px-6 py-4 hover:bg-accent/50 transition-all duration-200"
            >
              <div className="text-foreground font-mono" style={{ fontSize: '0.875rem' }}>{model.stageName}</div>
              <div className="text-foreground flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-full overflow-hidden bg-muted border border-border shrink-0">
                  {model.profileImageUrl ? (
                    <img src={model.profileImageUrl} alt={model.name} className="w-full h-full object-cover" />
                  ) : null}
                </div>
                <span className="truncate">{model.name}</span>
              </div>
              <div className="text-muted-foreground text-right">{model.mediaCount ?? 0}</div>
              <div className="text-right text-muted-foreground text-sm truncate">
                {(model.tags ?? []).slice(0, 2).join(", ")}
                {(model.tags?.length ?? 0) > 2 ? ` +${(model.tags?.length ?? 0) - 2}` : ""}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => openEditModal(model)}
                  className="p-2 hover:bg-accent rounded-lg transition-all duration-200 text-muted-foreground hover:text-foreground"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(model.id)}
                  className="p-2 hover:bg-destructive/10 rounded-lg transition-all duration-200 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))
          )}
        </div>
      </motion.div>

      <AnimatePresence>
        {isModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 flex items-center justify-center z-50 p-4"
            >
              <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <h2>{editingModel ? "Edit Model" : "Add New Model"}</h2>
                  <button
                    onClick={closeModal}
                    className="p-2 hover:bg-accent rounded-lg transition-all duration-200 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label>Stage name</Label>
                    <Input
                      value={formData.stageName}
                      onChange={(e) => setFormData({ ...formData, stageName: e.target.value })}
                      placeholder="e.g., luna_star"
                      required
                    />
                  </div>

                  <div>
                    <Label>Name</Label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g., Luna Star"
                      required
                    />
                  </div>

                  <div>
                    <Label>Profile image</Label>
                    <Input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setProfileImageFile(file);
                        if (file) {
                          setProfileImagePreview(URL.createObjectURL(file));
                        }
                      }}
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <div className="size-10 rounded-full overflow-hidden bg-muted border border-border">
                        {profileImagePreview ? (
                          <img src={profileImagePreview} alt="Profile preview" className="w-full h-full object-cover" />
                        ) : null}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {profileImageFile ? profileImageFile.name : "Optional avatar shown beside model names"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <Label>Tags (comma-separated)</Label>
                    <Input
                      value={formData.tags}
                      onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                      placeholder="portrait, studio, lifestyle"
                    />
                  </div>

                  <div className="flex gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={closeModal} className="flex-1">
                      Cancel
                    </Button>
                    <Button type="submit" className="flex-1">
                      {editingModel ? "Update" : "Create"}
                    </Button>
                  </div>
                </form>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
