export interface ModelConfig {
  id: string;
  provider: string;
  model_id: string;
  base_url?: string | null;
  api_key: string;
  temperature: number;
  top_p: number;
  n_sampling: number;
  force_stateless: boolean;
}

export interface ModelConfigForm {
  provider: string;
  model_id: string;
  base_url?: string;
  api_key: string;
  temperature: number;
  top_p: number;
  n_sampling: number;
  force_stateless: boolean;
}

export interface PromptTemplate {
  id: string;
  name: string;
  template_text: string;
  variables_json: Record<string, Record<string, string[]>>;
}

export interface PromptTemplateForm {
  name: string;
  template_text: string;
  variables_json: Record<string, Record<string, string[]>>;
}

export interface TestCase {
  id: string;
  template_id: string;
  prompt_text: string;
  tags_json: Record<string, string>;
}

export interface TestResult {
  id: string;
  test_case_id: string;
  model_id: string;
  output_text: string;
  iteration_index: number;
  raw_request_payload: Record<string, unknown>;
  raw_response_payload: Record<string, unknown>;
  status: "success" | "failed" | "rate_limited";
  created_at: string;
}

export interface ExecutionRequest {
  template_id: string;
  model_id: string;
}

export interface ExecutionStatus {
  total: number;
  completed: number;
  failed: number;
  running: boolean;
  results: TestResult[];
}

export interface ConnectionTestResult {
  success: boolean;
  message: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
