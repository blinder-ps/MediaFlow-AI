import { motion } from "motion/react";
import { Plus, Trash2, Edit2, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { useApi } from "../lib/useApi";

export function TagManagement() {
  const api = useApi();
  const [activeTab, setActiveTab] = useState<"tags" | "triggers">("tags");
  const [tags, setTags] = useState<Array<{ id: string; name: string }>>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const filteredTags = useMemo(() => tags, [tags]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const t = setTimeout(async () => {
      try {
        const data = await api.listTags(activeTab, { search: searchQuery.trim() || undefined });
        if (!cancelled) setTags(data);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [api, activeTab, searchQuery]);

  const addTag = async () => {
    const name = newTagName.trim();
    if (!name) return;
    try {
      await api.createTag(activeTab, name);
      setNewTagName("");
      const data = await api.listTags(activeTab, { search: searchQuery.trim() || undefined });
      setTags(data);
      toast.success(activeTab === "tags" ? "Tag added" : "Trigger added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add");
    }
  };

  const deleteTag = async (id: string) => {
    try {
      await api.deleteTag(activeTab, id);
      setTags((prev) => prev.filter((t) => t.id !== id));
      toast.success("Deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const rename = async (id: string, current: string) => {
    const name = prompt(`Rename ${activeTab === "tags" ? "tag" : "trigger"}`, current);
    if (!name) return;
    try {
      const updated = await api.updateTag(activeTab, id, name);
      setTags((prev) => prev.map((t) => (t.id === id ? updated : t)));
      toast.success("Updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    }
  };

  return (
    <div className="p-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mb-8"
      >
        <h1 className="mb-2">Tag Management</h1>
        <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
          Organize and manage content tags
        </p>
      </motion.div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="mb-6">
        <TabsList>
          <TabsTrigger value="tags">Tags</TabsTrigger>
          <TabsTrigger value="triggers">Triggers</TabsTrigger>
        </TabsList>
      </Tabs>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="flex gap-4 mb-6"
      >
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder={`Search ${activeTab}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 h-11 rounded-xl"
          />
        </div>

        <div className="flex gap-2">
          <Input
            placeholder={activeTab === "tags" ? "New tag name..." : "New trigger phrase..."}
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTag()}
            style={{ width: "200px" }}
          />
          <Button onClick={addTag} className="gap-2 rounded-xl">
            <Plus className="w-5 h-5" />
            {activeTab === "tags" ? "Add Tag" : "Add Trigger"}
          </Button>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="bg-card border border-border rounded-2xl overflow-hidden"
      >
        <div className="grid grid-cols-[1fr_160px] gap-4 px-6 py-4 border-b border-border bg-muted/30">
          <div className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
            {activeTab === "tags" ? "Tag" : "Trigger"}
          </div>
          <div className="text-muted-foreground text-right" style={{ fontSize: '0.875rem', fontWeight: 500 }}>Actions</div>
        </div>

        <div className="divide-y divide-border">
          {isLoading ? (
            <div className="p-6 text-sm text-muted-foreground">Loading…</div>
          ) : filteredTags.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">No results.</div>
          ) : (
            filteredTags.map((tag, index) => (
            <motion.div
              key={tag.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.3 + index * 0.03 }}
              className="grid grid-cols-[1fr_160px] gap-4 px-6 py-4 hover:bg-accent/50 transition-all duration-200"
            >
              <div className="flex items-center">
                <span className="px-3 py-1.5 bg-primary/10 text-primary rounded-lg" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  {tag.name}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => rename(tag.id, tag.name)}
                  className="p-2 hover:bg-accent rounded-lg transition-all duration-200 text-muted-foreground hover:text-foreground"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => deleteTag(tag.id)}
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
    </div>
  );
}
