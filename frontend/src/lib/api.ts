const API_BASE_URL = "http://127.0.0.1:8000/api/v1";

export interface User {
  id: number;
  full_name: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface StorageBoxInfo {
  box_id: string;
  sha256: string;
  box_filename: string;
  algorithm: string;
  raw_size_bytes: number;
  stripped_size_bytes: number;
  box_size_bytes: number;
  saved_percent: number;
  kept_files_count: number;
  skipped_junk_count: number;
  deduplicated: boolean;
}

export interface DockerfileAnalysis {
  base_images: string[];
  exposed_ports: number[];
  uses_non_root_user: boolean;
  hygiene_warnings: string[];
}

export interface DependencyItem {
  name: string;
  version: string;
  ecosystem: string;
  scope: "prod" | "dev" | string;
  source_file: string;
}

export interface ComposeServiceItem {
  name: string;
  image: string;
  source: string;
}

export interface ExternalDependencies {
  databases_and_storage: string[];
  ai_and_llm: string[];
  auth_and_security: string[];
  payments_and_comms: string[];
  cloud_and_infra: string[];
  compose_services: ComposeServiceItem[];
  outbound_domains: string[];
}

export interface RuntimeSurface {
  env_vars: string[];
  exposed_env_files: string[];
  entrypoints: string[];
  scripts: Record<string, string>;
}

export interface StaticRouteItem {
  method: string;
  path: string;
  file: string;
  line: number;
}

export interface ModuleItem {
  path: string;
  manifests: string[];
  ecosystems: string[];
}

export interface ArchitectureInfo {
  modules: ModuleItem[];
  ci_cd_and_infra: string[];
  static_routes_count: number;
  static_routes: StaticRouteItem[];
}

export interface ProjectProfileData {
  schema_version?: number;
  total_files?: number;
  languages?: string[];
  language_breakdown?: Record<string, number>;
  frameworks?: string[];
  dependency_count?: number;
  dependency_ecosystems?: Record<string, number>;
  dependencies?: DependencyItem[];
  sample_dependencies?: string[];
  ai_llm_detected?: boolean;
  ai_packages?: string[];
  external_dependencies?: ExternalDependencies;
  runtime_surface?: RuntimeSurface;
  architecture?: ArchitectureInfo;
  has_dockerfile?: boolean;
  dockerfile_paths?: string[];
  has_docker_compose?: boolean;
  dockerfile_analysis?: DockerfileAnalysis | null;
  auto_generated_dockerfile?: string | null;
  api_specs?: string[];
  existing_tests_count?: number;
  existing_tests_sample?: string[];
  commit_sha?: string;
  detected_branch?: string;
  archive_filename?: string;
  target_url?: string;
  http_status?: number;
  present_security_headers?: string[];
  missing_security_headers?: string[];
  openapi_detected?: boolean;
  detected_routes_count?: number;
  detected_routes_sample?: string[];
  recommended_plan?: string;
  recommendation_reason?: string;
  storage_box?: StorageBoxInfo;
}

export interface Project {
  id: number;
  owner_id: number;
  name: string;
  input_type: "git" | "zip" | "dockerfile" | "live_url";
  source_url: string | null;
  branch: string | null;
  status: string;
  profile_data: ProjectProfileData;
  created_at: string;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    let message = "Request failed. Please try again.";
    if (typeof data?.detail === "string") {
      message = data.detail;
    } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
      message = data.detail[0].msg;
    }
    throw new Error(message);
  }

  return data as T;
}

export const authApi = {
  register: (payload: { full_name: string; email: string; password: string }) =>
    request<User>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  me: (token: string) => request<User>("/auth/me", { method: "GET" }, token),
};

export const projectsApi = {
  list: (token: string) =>
    request<Project[]>("/projects", { method: "GET" }, token),

  profileGit: (
    token: string,
    payload: { repo_url: string; branch?: string; name?: string }
  ) =>
    request<Project>(
      "/projects/profile/git",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  profileLiveUrl: (
    token: string,
    payload: { target_url: string; openapi_url?: string; name?: string }
  ) =>
    request<Project>(
      "/projects/profile/url",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  profileZip: (token: string, file: File, name?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (name?.trim()) form.append("name", name.trim());
    return request<Project>(
      "/projects/profile/zip",
      { method: "POST", body: form },
      token
    );
  },

  profileDockerfile: (token: string, file: File, name?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (name?.trim()) form.append("name", name.trim());
    return request<Project>(
      "/projects/profile/dockerfile",
      { method: "POST", body: form },
      token
    );
  },

  reprofile: (token: string, projectId: number) =>
    request<Project>(`/projects/${projectId}/reprofile`, { method: "POST" }, token),

  remove: (token: string, projectId: number) =>
    request<void>(`/projects/${projectId}`, { method: "DELETE" }, token),
};