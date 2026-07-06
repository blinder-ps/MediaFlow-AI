import type { AuthState } from "../state/auth/types";

export type ApiOk<T> = { ok: true; data: T };
export type ApiErr = { ok: false; error: string; details?: unknown };
export type ApiResponse<T> = ApiOk<T> | ApiErr;

export type Role = "admin" | "editor";

export type ModelDto = {
  id: string;
  name: string;
  stageName: string;
  tags: string[];
  profileImageUrl?: string | null;
  profileImagePath?: string | null;
  createdAt: string;
  updatedAt: string;
  mediaCount?: number;
};

export type MediaStatus = "draft" | "pending" | "approved" | "rejected";
export type MediaType = "image" | "video";

export type MediaMetadataDto = {
  id: string;
  mediaId: string;
  description: string;
  tags: string[];
  triggers: string[];
  createdAt: string;
  updatedAt: string;
};

export type MediaDto = {
  id: string;
  modelId: string;
  fileUrl: string;
  storagePath: string;
  mimeType: string;
  type: MediaType;
  status: MediaStatus;
  createdAt: string;
  updatedAt: string;
  metadata?: MediaMetadataDto | null;
  model?: ModelDto;
};
export type AiJobStatus = "queued" | "processing" | "succeeded" | "failed";
export type AiJobStatusDto = {
  id: string;
  mediaId: string;
  status: AiJobStatus;
  attempts: number;
  lastError?: string | null;
};

export type DashboardDto = {
  totalModels: number;
  totalMedia: number;
  pendingReview: number;
  approvedMedia: number;
  recent: Array<{
    id: string;
    type: "upload" | "approval";
    title: string;
    time: string;
  }>;
};

function getBaseUrl() {
  return (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8787";
}

export class ApiClient {
  constructor(private auth: AuthState, private onUnauthorized?: () => void) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const url = `${getBaseUrl()}${path}`;
    const headers = new Headers(init?.headers ?? {});
    headers.set("accept", "application/json");
    if (!(init?.body instanceof FormData)) headers.set("content-type", "application/json");
    if (this.auth.token) headers.set("authorization", `Bearer ${this.auth.token}`);

    const res = await fetch(url, { ...init, headers });
    const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;

    if (res.status === 401) this.onUnauthorized?.();
    if (!res.ok || !json || (json as any).ok === false) {
      const message = (json as any)?.error ?? `Request failed: ${res.status}`;
      throw new Error(message);
    }

    return (json as ApiOk<T>).data;
  }

  getDashboard() {
    return this.request<DashboardDto>("/api/dashboard");
  }

  listModels(params?: { search?: string; tag?: string }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.tag) qs.set("tag", params.tag);
    return this.request<ModelDto[]>(`/api/models${qs.toString() ? `?${qs}` : ""}`);
  }
  createModel(input: { name: string; stageName: string; tags?: string[]; profileImage?: File | null }) {
    const fd = new FormData();
    fd.set("name", input.name);
    fd.set("stageName", input.stageName);
    fd.set("tags", JSON.stringify(input.tags ?? []));
    if (input.profileImage) fd.set("profileImage", input.profileImage);
    return this.request<ModelDto>("/api/models", { method: "POST", body: fd, headers: {} });
  }
  updateModel(modelId: string, input: { name?: string; stageName?: string; tags?: string[]; profileImage?: File | null }) {
    const fd = new FormData();
    if (input.name !== undefined) fd.set("name", input.name);
    if (input.stageName !== undefined) fd.set("stageName", input.stageName);
    if (input.tags !== undefined) fd.set("tags", JSON.stringify(input.tags));
    if (input.profileImage) fd.set("profileImage", input.profileImage);
    return this.request<ModelDto>(`/api/models/${modelId}`, { method: "PATCH", body: fd, headers: {} });
  }
  deleteModel(modelId: string) {
    return this.request<void>(`/api/models/${modelId}`, { method: "DELETE" });
  }

  listMedia(params?: { status?: MediaStatus; modelId?: string; tag?: string; limit?: number }) {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.modelId) qs.set("modelId", params.modelId);
    if (params?.tag) qs.set("tag", params.tag);
    if (params?.limit) qs.set("limit", String(params.limit));
    return this.request<MediaDto[]>(`/api/media${qs.toString() ? `?${qs}` : ""}`);
  }

  uploadMedia(input: { modelId: string; type: MediaType; files: File[] }) {
    const fd = new FormData();
    fd.set("modelId", input.modelId);
    fd.set("type", input.type);
    for (const f of input.files) fd.append("files", f);
    return this.uploadMediaWithProgress({
      formData: fd,
      onProgress: undefined,
    });
  }

  uploadMediaWithProgress(input: { formData: FormData; onProgress?: (progressPercent: number) => void }) {
    const url = `${getBaseUrl()}/api/media/upload`;
    return new Promise<{ items: Array<{ mediaId: string; aiJobId: string; fileName: string }>; errors: Array<{ originalName: string; error: string }> }>(
      (resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url, true);
        xhr.setRequestHeader("accept", "application/json");
        if (this.auth.token) xhr.setRequestHeader("authorization", `Bearer ${this.auth.token}`);

        xhr.upload.onprogress = (event) => {
          if (!input.onProgress || !event.lengthComputable) return;
          const nextProgress = Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100)));
          input.onProgress(nextProgress);
        };

        xhr.onload = () => {
          let json: ApiResponse<{ items: Array<{ mediaId: string; aiJobId: string; fileName: string }>; errors: Array<{ originalName: string; error: string }> }> | null =
            null;
          try {
            json = JSON.parse(xhr.responseText) as ApiResponse<{
              items: Array<{ mediaId: string; aiJobId: string; fileName: string }>;
              errors: Array<{ originalName: string; error: string }>;
            }>;
          } catch {
            json = null;
          }

          if (xhr.status === 401) this.onUnauthorized?.();
          if (xhr.status < 200 || xhr.status >= 300 || !json || (json as any).ok === false) {
            const message = (json as any)?.error ?? `Request failed: ${xhr.status}`;
            reject(new Error(message));
            return;
          }

          resolve((json as ApiOk<{ items: Array<{ mediaId: string; aiJobId: string; fileName: string }>; errors: Array<{ originalName: string; error: string }> }>).data);
        };
        xhr.onerror = () => reject(new Error("Network error while uploading files"));
        xhr.send(input.formData);
      }
    );
  }

  getAiJobStatuses(ids: string[]) {
    const qs = new URLSearchParams();
    qs.set("ids", ids.join(","));
    return this.request<{ jobs: AiJobStatusDto[]; summary: Record<AiJobStatus, number> }>(`/api/media/jobs/status?${qs.toString()}`);
  }

  updateMedia(mediaId: string, input: { status?: MediaStatus; description?: string; tags?: string[]; triggers?: string[] }) {
    return this.request<void>(`/api/media/${mediaId}`, { method: "PATCH", body: JSON.stringify(input) });
  }

  bulkReview(items: Array<{ mediaId: string; action: "approve" | "reject" }>) {
    return this.request<Array<{ mediaId: string; ok: boolean; error?: string }>>("/api/media/bulk-review", {
      method: "POST",
      body: JSON.stringify({ items }),
    });
  }

  listTags(kind: "tags" | "triggers", params?: { search?: string }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    return this.request<Array<{ id: string; name: string }>>(`/api/${kind}${qs.toString() ? `?${qs}` : ""}`);
  }

  createTag(kind: "tags" | "triggers", name: string) {
    return this.request<{ id: string; name: string }>(`/api/${kind}`, {
      method: "POST",
      body: JSON.stringify({ name }),
    });
  }

  updateTag(kind: "tags" | "triggers", id: string, name: string) {
    return this.request<{ id: string; name: string }>(`/api/${kind}/${id}`, {
      method: "PUT",
      body: JSON.stringify({ name }),
    });
  }

  deleteTag(kind: "tags" | "triggers", id: string) {
    return this.request<void>(`/api/${kind}/${id}`, { method: "DELETE" });
  }

  getSettings(keys?: string[]) {
    const qs = keys?.length ? `?keys=${encodeURIComponent(keys.join(","))}` : "";
    return this.request<Array<{ id: string; key: string; value: any }>>(`/api/settings${qs}`);
  }
  setSetting(key: string, value: unknown) {
    return this.request<{ id: string; key: string; value: any }>(`/api/settings`, {
      method: "PUT",
      body: JSON.stringify({ key, value }),
    });
  }
}

