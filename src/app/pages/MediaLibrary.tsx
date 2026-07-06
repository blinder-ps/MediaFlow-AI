import { motion } from "motion/react";
import { Search, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useApi } from "../lib/useApi";
import type { MediaDto, MediaStatus, ModelDto } from "../lib/api";

const BLUR_IMAGES_STORAGE_KEY = "media-library.blur-images";

export function MediaLibrary() {
  const api = useApi();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"all" | MediaStatus>("all");
  const [selectedModel, setSelectedModel] = useState<string>("all");
  const [blurImages, setBlurImages] = useState(false);
  const [models, setModels] = useState<ModelDto[]>([]);
  const [media, setMedia] = useState<MediaDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.listModels();
        if (!cancelled) setModels(data);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load models");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const t = setTimeout(async () => {
      try {
        const data = await api.listMedia({
          status: selectedStatus === "all" ? undefined : selectedStatus,
          modelId: selectedModel === "all" ? undefined : selectedModel,
          tag: searchQuery.trim() || undefined,
          limit: 60,
        });
        if (!cancelled) setMedia(data);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load media");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [api, searchQuery, selectedStatus, selectedModel]);

  useEffect(() => {
    const stored = window.localStorage.getItem(BLUR_IMAGES_STORAGE_KEY);
    if (stored === "1") setBlurImages(true);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(BLUR_IMAGES_STORAGE_KEY, blurImages ? "1" : "0");
  }, [blurImages]);

  return (
    <div className="p-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="mb-2">Media Library</h1>
        <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
          Browse and manage all media content
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="flex flex-wrap gap-3 mt-6 mb-5"
      >
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by tag..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-input border border-border rounded-xl pl-12 pr-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
          />
        </div>

        <select
          value={selectedModel}
          onChange={(e) => setSelectedModel(e.target.value)}
          className="bg-input border border-border rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
          style={{ minWidth: "180px" }}
        >
          <option value="all">All Models</option>
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedStatus("all")}
            className={`px-4 py-3 rounded-xl transition-all duration-200 ${
              selectedStatus === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-input border border-border text-foreground hover:border-primary/30"
            }`}
          >
            All
          </button>
          <button
            onClick={() => setSelectedStatus("approved")}
            className={`px-4 py-3 rounded-xl transition-all duration-200 ${
              selectedStatus === "approved"
                ? "bg-success text-white"
                : "bg-input border border-border text-foreground hover:border-success/30"
            }`}
          >
            Approved
          </button>
          <button
            onClick={() => setSelectedStatus("pending")}
            className={`px-4 py-3 rounded-xl transition-all duration-200 ${
              selectedStatus === "pending"
                ? "bg-warning text-white"
                : "bg-input border border-border text-foreground hover:border-warning/30"
            }`}
          >
            Pending
          </button>
          <button
            onClick={() => setSelectedStatus("rejected")}
            className={`px-4 py-3 rounded-xl transition-all duration-200 ${
              selectedStatus === "rejected"
                ? "bg-destructive text-destructive-foreground"
                : "bg-input border border-border text-foreground hover:border-destructive/30"
            }`}
          >
            Rejected
          </button>
          <button
            onClick={() => setBlurImages((prev) => !prev)}
            className={`px-4 py-3 rounded-xl transition-all duration-200 ${
              blurImages
                ? "bg-primary text-primary-foreground"
                : "bg-input border border-border text-foreground hover:border-primary/30"
            }`}
          >
            {blurImages ? "Blur Images: On" : "Blur Images"}
          </button>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4"
      >
        {isLoading ? (
          <div className="col-span-4 text-sm text-muted-foreground">Loading media…</div>
        ) : media.length === 0 ? (
          <div className="col-span-4 text-sm text-muted-foreground">No media found.</div>
        ) : (
          media.map((item, index) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: 0.3 + index * 0.02 }}
            whileHover={{ scale: 1.03 }}
            className="group relative bg-card border border-border rounded-xl overflow-hidden cursor-pointer transition-all duration-300 hover:border-primary/50 hover:shadow-md hover:shadow-primary/10"
          >
            <div className="aspect-square bg-gradient-to-br from-primary/20 via-accent to-secondary/20 relative overflow-hidden">
              {item.type === "video" ? (
                <video src={item.fileUrl} className="absolute inset-0 w-full h-full object-cover" muted playsInline />
              ) : (
                <img
                  src={item.fileUrl}
                  alt={item.id}
                  className={`absolute inset-0 w-full h-full object-cover transition-[filter] duration-300 ${
                    blurImages ? "blur-md" : "blur-0"
                  }`}
                />
              )}
              {item.type === "video" && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/20 backdrop-blur-[1px]">
                  <div className="w-12 h-12 bg-primary/90 rounded-full flex items-center justify-center shadow-lg">
                    <Play className="w-6 h-6 text-primary-foreground ml-0.5" />
                  </div>
                </div>
              )}
            </div>

            <div className="p-3">
              <div className="flex flex-wrap gap-1.5 mb-2 min-h-7">
                {(item.metadata?.tags ?? []).slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 bg-muted text-muted-foreground rounded-md"
                    style={{ fontSize: '0.75rem', fontWeight: 500 }}
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground inline-flex items-center gap-1.5 min-w-0" style={{ fontSize: '0.75rem' }}>
                  <span className="size-4 rounded-full overflow-hidden bg-muted border border-border shrink-0">
                    {item.model?.profileImageUrl ? (
                      <img src={item.model.profileImageUrl} alt={item.model.name} className="w-full h-full object-cover" />
                    ) : null}
                  </span>
                  <span className="truncate">{item.model?.name ?? "—"}</span>
                </span>
                <span
                  className={`px-2.5 py-1 rounded-lg ${
                    item.status === "approved"
                      ? "bg-success/10 text-success"
                      : item.status === "pending"
                      ? "bg-warning/10 text-warning"
                      : "bg-destructive/10 text-destructive"
                  }`}
                  style={{ fontSize: '0.75rem', fontWeight: 500 }}
                >
                  {item.status}
                </span>
              </div>
            </div>
          </motion.div>
        ))
        )}
      </motion.div>
    </div>
  );
}
