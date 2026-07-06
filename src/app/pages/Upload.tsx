import { motion } from "motion/react";
import { Upload as UploadIcon, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useApi } from "../lib/useApi";
import type { MediaType, ModelDto } from "../lib/api";

interface UploadFile {
  id: string;
  name: string;
  size: number;
  progress: number;
  file: File;
}

export function Upload() {
  const api = useApi();
  const navigate = useNavigate();
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [modelSearch, setModelSearch] = useState("");
  const [models, setModels] = useState<ModelDto[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [mediaType, setMediaType] = useState<MediaType>("image");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [aiProgress, setAiProgress] = useState(0);
  const [aiStatusText, setAiStatusText] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedModelObj = useMemo(
    () => models.find((m) => m.id === selectedModel) ?? null,
    [selectedModel]
  );

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      setIsLoadingModels(true);
      try {
        const data = await api.listModels({ search: modelSearch.trim() || undefined });
        if (!cancelled) setModels(data);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load models");
      } finally {
        if (!cancelled) setIsLoadingModels(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [api, modelSearch]);

  useEffect(() => {
    // If the current selection is filtered out, clear it.
    if (selectedModel && !models.some((m) => m.id === selectedModel)) {
      setSelectedModel(null);
      return;
    }
    // With exactly one result, auto-select it so upload is never blocked.
    if (!selectedModel && models.length === 1) {
      setSelectedModel(models[0].id);
    }
  }, [models, selectedModel]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files);
    const onlySupported = dropped.filter((f) =>
      mediaType === "image" ? f.type.startsWith("image/") : f.type.startsWith("video/")
    );
    if (onlySupported.length !== dropped.length) {
      toast.error(`Some files were ignored. Only ${mediaType}s are allowed for current upload type.`);
    }
    setFiles((prev) => [
      ...prev,
      ...onlySupported.map((file, index) => ({
        id: `${Date.now()}-${index}`,
        name: file.name,
        size: file.size,
        progress: 0,
        file,
      })),
    ]);
  };

  const removeFile = (id: string) => {
    setFiles(files.filter((f) => f.id !== id));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const acceptValue = mediaType === "image" ? "image/*" : "video/*";

  const updateDisplayedUploadProgress = (next: number) => {
    setUploadProgress(next);
    setFiles((prev) => prev.map((f) => ({ ...f, progress: next })));
  };

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  return (
    <div className="p-8 flex items-center justify-center min-h-screen">
      <div className="w-full max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="text-center mb-8"
        >
          <h1 className="mb-2">Upload Media</h1>
          <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
            Select a model and upload files
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="mb-6"
        >
          <label
            className="block text-foreground mb-2 text-sm font-medium"
          >
            Assign to model
          </label>
          <Input
            placeholder="Search models by name or handle…"
            value={modelSearch}
            onChange={(e) => setModelSearch(e.target.value)}
            className="mb-2 h-11 rounded-xl"
          />
          <select
            size={5}
            value={selectedModel ?? ""}
            onChange={(e) => setSelectedModel(e.target.value || null)}
            className="w-full bg-input border border-border rounded-xl px-3 py-2 text-sm text-foreground min-h-[220px]"
          >
            <option value="" disabled>
              {models.length === 0 ? "No models found" : "Select a model"}
            </option>
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name} (@{model.stageName})
              </option>
            ))}
          </select>
          {selectedModelObj ? (
            <div className="mt-2 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <div className="size-5 rounded-full overflow-hidden bg-muted border border-border">
                {selectedModelObj.profileImageUrl ? (
                  <img
                    src={selectedModelObj.profileImageUrl}
                    alt={selectedModelObj.name}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <span>
                Selected: {selectedModelObj.name} (@{selectedModelObj.stageName})
              </span>
            </div>
          ) : null}
          <p className="mt-1 text-xs text-muted-foreground text-center">
            {isLoadingModels ? "Searching…" : ""}
          </p>
        </motion.div>

        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="text-sm font-medium">Upload type</div>
          <div className="flex gap-2">
            <Button
              variant={mediaType === "image" ? "default" : "outline"}
              onClick={() => setMediaType("image")}
              type="button"
              className="rounded-xl"
            >
              Images
            </Button>
            <Button
              variant={mediaType === "video" ? "default" : "outline"}
              onClick={() => setMediaType("video")}
              type="button"
              className="rounded-xl"
            >
              Videos
            </Button>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-16 text-center transition-all duration-300 cursor-pointer ${
            isDragging
              ? "border-primary bg-primary/5 scale-105"
              : "border-border hover:border-primary/50 hover:bg-accent/30"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={acceptValue}
            className="hidden"
            onChange={(e) => {
              const selected = Array.from(e.target.files ?? []);
              setFiles((prev) => [
                ...prev,
                ...selected.map((file, index) => ({
                  id: `${Date.now()}-${index}`,
                  name: file.name,
                  size: file.size,
                  progress: 0,
                  file,
                })),
              ]);
              // allow same file reselection
              e.currentTarget.value = "";
            }}
          />
          <motion.div
            animate={{ y: isDragging ? -10 : 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <UploadIcon className="w-10 h-10 text-primary" />
            </div>
            <h2 className="mb-2">Drop files here</h2>
            <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
              Supports {mediaType === "image" ? "JPG, PNG, WEBP" : "MP4, MOV, MKV"} up to 500MB
            </p>
            <Button type="button" variant="outline" className="mt-4 rounded-xl">
              Browse files
            </Button>
          </motion.div>
        </motion.div>

        {files.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mt-8"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3>Ready to upload {files.length} files</h3>
              <Button
                className="rounded-xl"
                disabled={!selectedModel || files.length === 0 || isUploading}
                onClick={async () => {
                  if (!selectedModel) {
                    toast.error("Select a model first");
                    return;
                  }
                  setIsUploading(true);
                  setAiStatusText("");
                  setAiProgress(0);
                  try {
                    updateDisplayedUploadProgress(0);
                    const fd = new FormData();
                    fd.set("modelId", selectedModel);
                    fd.set("type", mediaType);
                    for (const f of files) fd.append("files", f.file);
                    const uploadResult = await api.uploadMediaWithProgress({
                      formData: fd,
                      onProgress: (next) => {
                        // Keep 0-99% for network upload and reserve completion for server response.
                        updateDisplayedUploadProgress(Math.min(next, 99));
                      },
                    });
                    updateDisplayedUploadProgress(100);

                    const jobIds = uploadResult.items.map((x) => x.aiJobId);
                    if (jobIds.length > 0) {
                      setAiStatusText("Generating descriptions, tags, and triggers...");
                      const deadline = Date.now() + 2 * 60 * 1000;
                      let done = false;
                      while (!done && Date.now() < deadline) {
                        const status = await api.getAiJobStatuses(jobIds);
                        const total = Math.max(1, jobIds.length);
                        const completed = status.summary.succeeded + status.summary.failed;
                        setAiProgress(Math.round((completed / total) * 100));
                        if (completed >= total) {
                          done = true;
                          break;
                        }
                        await wait(1200);
                      }
                    }

                    const failedCount = uploadResult.errors.length;
                    if (failedCount > 0) {
                      toast.warning(`Upload complete with ${failedCount} failed file(s).`);
                    } else {
                      toast.success("Upload and AI metadata processing completed.");
                    }
                    setAiStatusText("Metadata ready for review.");
                    setTimeout(() => {
                      navigate(uploadResult.items.length > 1 ? "/bulk-review" : "/review");
                    }, 450);
                    setTimeout(() => {
                      setFiles([]);
                      setUploadProgress(0);
                      setAiProgress(0);
                      setAiStatusText("");
                    }, 900);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Upload failed");
                    updateDisplayedUploadProgress(0);
                    setAiProgress(0);
                    setAiStatusText("");
                  } finally {
                    setIsUploading(false);
                  }
                }}
              >
                {isUploading ? "Uploading…" : "Upload now"}
              </Button>
            </div>
            <div className="space-y-3">
              {isUploading ? (
                <div className="bg-card border border-border rounded-xl p-4 space-y-3">
                  <div className="text-sm text-foreground">Upload progress: {uploadProgress}%</div>
                  <div className="bg-muted rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                      transition={{ duration: 0.25 }}
                      className="bg-primary h-full rounded-full"
                    />
                  </div>
                  <div className="text-sm text-foreground">AI metadata progress: {aiProgress}%</div>
                  <div className="bg-muted rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${aiProgress}%` }}
                      transition={{ duration: 0.25 }}
                      className="bg-success h-full rounded-full"
                    />
                  </div>
                  <div className="text-xs text-muted-foreground">{aiStatusText || "Waiting for AI processing to start..."}</div>
                </div>
              ) : null}
              {files.map((file, index) => (
                <motion.div
                  key={file.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  className="bg-card border border-border rounded-xl p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="text-foreground truncate">{file.name}</div>
                      <div className="text-muted-foreground" style={{ fontSize: '0.75rem' }}>
                        {formatFileSize(file.size)}
                      </div>
                    </div>
                    <button
                      onClick={() => removeFile(file.id)}
                      className="ml-4 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="bg-muted rounded-full h-2 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${file.progress}%` }}
                      transition={{ duration: 0.5 }}
                      className="bg-primary h-full rounded-full"
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
