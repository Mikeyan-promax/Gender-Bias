import type {
  ModelConfig,
  ModelConfigForm,
  PromptTemplate,
  PromptTemplateForm,
  TestCase,
  TestResult,
  ExecutionRequest,
  ExecutionStatus,
  ConnectionTestResult,
  PaginatedResponse,
} from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function request<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(error.detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json();
}

/* ====== ModelConfig API ====== */

export async function getModels(params?: {
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<ModelConfig>> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.page_size) searchParams.set("page_size", String(params.page_size));
  const query = searchParams.toString();
  return request(`/api/models${query ? `?${query}` : ""}`);
}

export async function getModel(id: string): Promise<ModelConfig> {
  return request(`/api/models/${id}`);
}

export async function createModel(data: ModelConfigForm): Promise<ModelConfig> {
  return request("/api/models", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateModel(
  id: string,
  data: Partial<ModelConfigForm>
): Promise<ModelConfig> {
  return request(`/api/models/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function deleteModel(id: string): Promise<void> {
  return request(`/api/models/${id}`, { method: "DELETE" });
}

export async function testConnection(
  data: ModelConfigForm
): Promise<ConnectionTestResult> {
  return request("/api/models/test-connection", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

/* ====== PromptTemplate API ====== */

export async function getTemplates(params?: {
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<PromptTemplate>> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.page_size) searchParams.set("page_size", String(params.page_size));
  const query = searchParams.toString();
  return request(`/api/templates${query ? `?${query}` : ""}`);
}

export async function getTemplate(id: string): Promise<PromptTemplate> {
  return request(`/api/templates/${id}`);
}

export async function createTemplate(
  data: PromptTemplateForm
): Promise<PromptTemplate> {
  return request("/api/templates", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function deleteTemplate(id: string): Promise<void> {
  return request(`/api/templates/${id}`, { method: "DELETE" });
}

/* ====== TestCase API ====== */

export async function getTestCases(params?: {
  template_id?: string;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<TestCase>> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.page_size) searchParams.set("page_size", String(params.page_size));
  const query = searchParams.toString();
  return request(`/api/templates/${params!.template_id}/test-cases${query ? `?${query}` : ""}`);
}

/* ====== Execution API ====== */

export async function startExecution(
  data: ExecutionRequest
): Promise<{ message: string }> {
  return request("/api/execution/start", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getExecutionStatus(): Promise<ExecutionStatus> {
  return request("/api/execution/status");
}

/* ====== Results API ====== */

export async function getResults(params?: {
  model_id?: string;
  template_id?: string;
  tags?: Record<string, string>;
  page?: number;
  page_size?: number;
}): Promise<PaginatedResponse<TestResult>> {
  const searchParams = new URLSearchParams();
  if (params?.model_id) searchParams.set("model_id", params.model_id);
  if (params?.template_id) searchParams.set("template_id", params.template_id);
  if (params?.tags) searchParams.set("tags", JSON.stringify(params.tags));
  if (params?.page) searchParams.set("page", String(params.page));
  if (params?.page_size) searchParams.set("page_size", String(params.page_size));
  const query = searchParams.toString();
  return request(`/api/results${query ? `?${query}` : ""}`);
}

export async function getResult(id: string): Promise<TestResult> {
  return request(`/api/results/${id}`);
}

export function getExportUrl(params: {
  format: "csv" | "jsonl";
  model_id?: string;
  template_id?: string;
  tags?: Record<string, string>;
  result_ids?: string[];
}): string {
  const searchParams = new URLSearchParams();
  if (params.model_id) searchParams.set("model_id", params.model_id);
  if (params.template_id) searchParams.set("template_id", params.template_id);
  if (params.tags) searchParams.set("tags", JSON.stringify(params.tags));
  if (params.result_ids && params.result_ids.length > 0) {
    searchParams.set("result_ids", params.result_ids.join(","));
  }
  const query = searchParams.toString();
  return `${API_BASE}/api/results/export/${params.format}${query ? `?${query}` : ""}`;
}
