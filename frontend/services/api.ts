const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:8080";

export type HealthResponse = {
  status: string;
  service: string;
};

export type User = {
  id: string;
  email: string;
  createdAt: string;
};

export type AuthResponse = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
};

export type FaceProfileStatus = {
  enrolled: boolean;
  updatedAt: string | null;
};

export type FaceProfile = {
  id: string;
  enrolledAt: string;
  updatedAt: string;
};

type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get fieldErrors(): FieldErrors | undefined {
    if (
      this.details &&
      typeof this.details === "object" &&
      !Array.isArray(this.details)
    ) {
      return this.details as FieldErrors;
    }
    return undefined;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  formData?: FormData;
  token?: string | null;
  signal?: AbortSignal;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, formData, token, signal } = options;
  const headers: Record<string, string> = { Accept: "application/json" };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (formData) {
    // The browser adds the multipart boundary; never set Content-Type manually.
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: formData ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the NextFace backend.");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const code =
      payload && typeof payload.error === "string"
        ? payload.error
        : `HTTP_${response.status}`;
    const message =
      payload && typeof payload.message === "string"
        ? payload.message
        : "The request failed.";
    throw new ApiError(response.status, code, message, payload?.details);
  }

  return payload as T;
}

/**
 * Checks that the NextFace backend is reachable.
 */
export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>("/api/health", { signal });
}

export async function registerUser(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: { email, password },
  });
}

export async function loginUser(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return request<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export async function getCurrentUser(token: string): Promise<User> {
  return request<User>("/api/auth/me", { token });
}

export async function getFaceProfile(token: string): Promise<FaceProfileStatus> {
  return request<FaceProfileStatus>("/api/face/profile", { token });
}

export async function enrollFace(
  token: string,
  image: File,
  overwrite = false,
): Promise<FaceProfile> {
  const formData = new FormData();
  formData.append("image", image);
  return request<FaceProfile>(
    `/api/face/enroll?overwrite=${overwrite ? "true" : "false"}`,
    { method: "POST", formData, token },
  );
}

export async function deleteFaceProfile(token: string): Promise<void> {
  await request<void>("/api/face/profile", { method: "DELETE", token });
}

export interface AuthorizeResponse {
  redirectUrl: string;
  expiresAt: string;
}

export async function authorizeApplication(
  token: string,
  params: {
    clientId: string;
    redirectUri: string;
    state?: string | null;
    deny?: boolean;
  },
): Promise<AuthorizeResponse> {
  const query = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
  });
  if (params.state) {
    query.set("state", params.state);
  }
  if (params.deny) {
    query.set("deny", "true");
  }
  return request<AuthorizeResponse>(`/api/integration/authorize?${query}`, {
    token,
  });
}

export type AuthorizationContext = {
  applicationName: string;
  clientId: string;
  redirectUri: string;
};

export async function getAuthorizationContext(
  token: string,
  params: { clientId: string; redirectUri: string },
): Promise<AuthorizationContext> {
  const query = new URLSearchParams({
    client_id: params.clientId,
    redirect_uri: params.redirectUri,
  });
  return request<AuthorizationContext>(
    `/api/integration/authorize/context?${query}`,
    { token },
  );
}

export type Application = {
  id: string;
  name: string;
  clientId: string;
  redirectUrl: string;
  enabled: boolean;
  createdAt: string;
};

export type ApplicationCreated = Application & {
  clientSecret: string;
};

export async function listApplications(token: string): Promise<Application[]> {
  return request<Application[]>("/api/applications", { token });
}

export async function createApplication(
  token: string,
  input: { name: string; redirectUrl: string },
): Promise<ApplicationCreated> {
  return request<ApplicationCreated>("/api/applications", {
    method: "POST",
    body: input,
    token,
  });
}

export async function rotateApplicationSecret(
  token: string,
  applicationId: string,
): Promise<{ clientSecret: string }> {
  return request<{ clientSecret: string }>(
    `/api/applications/${applicationId}/secret`,
    { method: "POST", token },
  );
}

export async function deleteApplication(
  token: string,
  applicationId: string,
): Promise<void> {
  await request<void>(`/api/applications/${applicationId}`, {
    method: "DELETE",
    token,
  });
}

export async function getApplicationPublicInfo(
  clientId: string,
): Promise<{ name: string }> {
  return request<{ name: string }>(
    `/api/applications/public/${encodeURIComponent(clientId)}`,
  );
}

export async function loginWithFace(
  email: string,
  image: File,
): Promise<AuthResponse> {
  const formData = new FormData();
  formData.append("email", email);
  formData.append("image", image);
  return request<AuthResponse>("/api/face/login", {
    method: "POST",
    formData,
  });
}

export { API_BASE_URL };
