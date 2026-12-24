"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

type User = {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
  plan: "FREE" | "PRO" | "BUSINESS";
};
type Issue = {
  id: string;
  category: string;
  code: string;
  title: string;
  description: string;
  severity: string;
  status: string;
  actualValue: string | null;
  expectedValue: string | null;
  recommendation: string | null;
  evidence: unknown;
  affectedUrl: string;
};
type PerformanceAnalysis =
  | {
      status: "complete";
      responseTimeMs: number;
      htmlBytes: number;
      summary: string;
      recommendations: string[];
      model: string;
    }
  | {
      status: "not_configured" | "failed";
      responseTimeMs: number;
      htmlBytes: number;
      message: string;
    };
type Audit = {
  id: string;
  status: string;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
  overallScore: number | null;
  scoreBreakdown: {
    categories: Record<string, number>;
    deductions: Record<string, number>;
    methodology: string;
  } | null;
  performanceAnalysis: PerformanceAnalysis | null;
  project: { id: string; name: string; domain: string };
  pages: { id: string; url: string; statusCode: number | null; title: string | null }[];
  issues: Issue[];
};
type AuditHistoryItem = {
  id: string;
  status: string;
  overallScore: number | null;
  createdAt: string;
  _count: { issues: number; pages: number };
};
type Project = {
  id: string;
  name: string;
  domain: string;
  updatedAt: string;
  scheduleEnabled: boolean;
  auditIntervalMinutes: number;
  nextScheduledAt: string | null;
  audits: {
    id: string;
    status: string;
    overallScore: number | null;
    createdAt: string;
    _count: { issues: number; pages: number };
  }[];
  _count: { audits: number };
};
type PlanName = "FREE" | "PRO" | "BUSINESS";
type PlanLimits = {
  name: string;
  maxWebsites: number | null;
  minimumIntervalMinutes: number;
  aiSuggestions: boolean;
  priority: number;
};
type BillingOverview = {
  plan: PlanName;
  subscriptionStatus: string;
  subscriptionEndsAt: string | null;
  limits: PlanLimits;
  catalog: Record<PlanName, PlanLimits>;
  billingProvider: string;
};
type AdminUser = {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
  disabled: boolean;
  plan: PlanName;
  subscriptionStatus: string;
  createdAt: string;
  _count: { projects: number };
};
type LighthouseMetric = { value: number | null; displayValue: string | null };
type LighthouseAudit = {
  id: string;
  title: string;
  description: string;
  score: number | null;
  displayValue: string | null;
};
type LighthouseReport = {
  id: string;
  jobId: string;
  url: string;
  device: "mobile" | "desktop";
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
  scores: {
    performance: number | null;
    accessibility: number | null;
    bestPractices: number | null;
    seo: number | null;
  };
  metrics: {
    fcp: LighthouseMetric;
    lcp: LighthouseMetric;
    speedIndex: LighthouseMetric;
    tbt: LighthouseMetric;
    cls: LighthouseMetric;
    tti: LighthouseMetric;
    ttfb: LighthouseMetric;
  } | null;
  audits: LighthouseAudit[] | null;
  recommendations: { model: string; summary: string; recommendations: string[] } | null;
  errorMessage: string | null;
  createdAt: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const send = () => fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  let response = await send();
  const authPublicPaths = [
    "/auth/login",
    "/auth/register",
    "/auth/refresh",
    "/auth/forgot-password",
    "/auth/reset-password",
  ];
  if (response.status === 401 && !authPublicPaths.includes(path)) {
    const refreshed = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    }).catch(() => null);
    if (refreshed?.ok) response = await send();
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (name === "grid") return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>;
  if (name === "globe") return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>;
  if (name === "chart") return <svg {...common}><path d="M3 3v18h18M8 15l4-4 3 3 6-7" /></svg>;
  if (name === "settings") return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4L17 17.4a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V4a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2.9Z" /></svg>;
  if (name === "plus") return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
  if (name === "arrow") return <svg {...common}><path d="M7 17 17 7M7 7h10v10" /></svg>;
  if (name === "logout") return <svg {...common}><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6" /></svg>;
  if (name === "search") return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>;
  if (name === "chevron") return <svg {...common}><path d="m9 18 6-6-6-6" /></svg>;
  if (name === "trash") return <svg {...common}><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 8v4l2.5 2" /></svg>;
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [registering, setRegistering] = useState(false);
  const [requestingReset, setRequestingReset] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (requestingReset) {
        await request("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setResetRequested(true);
        return;
      }
      const result = await request<{ user: User }>(`/auth/${registering ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onAuthenticated(result.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Brand />
        <p className="eyebrow">YOUR SITE HEALTH, AT A GLANCE</p>
        <h1>{requestingReset ? "Reset your password" : registering ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-copy">{requestingReset ? "Enter your account email. If it exists, the backend will log a one-time reset link." : "Sign in to organize your website audits and track improvements over time."}</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          {!requestingReset && <>
            <label htmlFor="password">Password</label>
            <input id="password" type="password" minLength={10} autoComplete={registering ? "new-password" : "current-password"} required value={password} onChange={(event) => setPassword(event.target.value)} />
          </>}
          {registering && <span className="field-note">Use at least 10 characters.</span>}
          {resetRequested && <p className="form-success" role="status">If that account exists, a reset link is available in the backend console.</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary auth-submit" disabled={busy}>
            {busy ? "Please wait…" : requestingReset ? "Send reset link" : registering ? "Create account" : "Sign in"}
          </button>
        </form>
        {!requestingReset && !registering && <p className="auth-switch">
          <button onClick={() => { setRequestingReset(true); setResetRequested(false); setError(""); }}>Forgot password?</button>
        </p>}
        <p className="auth-switch">
          {requestingReset ? "Remembered your password?" : registering ? "Already have an account?" : "New to SiteAudit Pro?"}{" "}
          <button onClick={() => { setRequestingReset(false); setRegistering(requestingReset ? false : !registering); setResetRequested(false); setError(""); }}>
            {requestingReset || registering ? "Sign in" : "Create account"}
          </button>
        </p>
      </div>
    </main>
  );
}

function Brand() {
  return <div className="brand"><div className="brand-mark">S</div><span>siteaudit<span className="brand-light">pro</span></span></div>;
}

function formatBytes(bytes: number) {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [apiError, setApiError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [domain, setDomain] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [auditDetail, setAuditDetail] = useState<Audit | null>(null);
  const [auditHistory, setAuditHistory] = useState<AuditHistoryItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [billing, setBilling] = useState<BillingOverview | null>(null);
  const [billingError, setBillingError] = useState("");
  const [billingBusy, setBillingBusy] = useState(false);
  const [scheduleBusyProjectId, setScheduleBusyProjectId] = useState<string | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [adminError, setAdminError] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminBusyUserId, setAdminBusyUserId] = useState<string | null>(null);
  const [lighthouseReports, setLighthouseReports] = useState<LighthouseReport[]>([]);
  const [lighthouseProjectId, setLighthouseProjectId] = useState("");
  const [lighthouseDevice, setLighthouseDevice] = useState<"mobile" | "desktop">("mobile");
  const [lighthouseSubmitting, setLighthouseSubmitting] = useState(false);
  const [lighthouseLoading, setLighthouseLoading] = useState(false);
  const [lighthouseError, setLighthouseError] = useState("");
  const [selectedLighthouseId, setSelectedLighthouseId] = useState<string | null>(null);
  const activeAuditId = auditDetail?.id;
  const activeAuditStatus = auditDetail?.status;

  const loadProjects = useCallback(async () => {
    const result = await request<Project[]>("/projects");
    setProjects(result);
  }, []);

  const loadBilling = useCallback(async () => {
    const result = await request<BillingOverview>("/billing");
    setBilling(result);
    setBillingError("");
  }, []);

  const loadAdminUsers = useCallback(async () => {
    setAdminLoading(true);
    try {
      const result = await request<AdminUser[]>("/admin/users");
      setAdminUsers(result);
      setAdminError("");
    } catch (reason) {
      setAdminError(reason instanceof Error ? reason.message : "Could not load accounts");
    } finally {
      setAdminLoading(false);
    }
  }, []);

  const loadLighthouseHistory = useCallback(async () => {
    const result = await request<{ items: LighthouseReport[] }>(
      "/lighthouse/history?page=1&limit=20&sort=desc",
    );
    setLighthouseReports(result.items);
    setLighthouseError("");
  }, []);

  useEffect(() => {
    let active = true;
    request<{ status: string }>("/health")
      .then(() => { if (active) setApiOnline(true); })
      .catch(() => { if (active) setApiOnline(false); });
    request<User>("/auth/me")
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
        request<Project[]>("/projects")
          .then((result) => { if (active) setProjects(result); })
          .catch((reason: unknown) => {
            if (active) setApiError(reason instanceof Error ? reason.message : "Could not load projects");
          });
        loadBilling().catch((reason: unknown) => {
          if (active) setBillingError(reason instanceof Error ? reason.message : "Could not load plan details");
        });
        if (currentUser.role === "ADMIN") void loadAdminUsers();
        loadLighthouseHistory().catch((reason: unknown) => {
            if (active) setLighthouseError(reason instanceof Error ? reason.message : "Could not load Lighthouse history");
        });
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadAdminUsers, loadBilling, loadLighthouseHistory]);

  useEffect(() => {
    if (!projects.some((project) => ["QUEUED", "RUNNING"].includes(project.audits[0]?.status ?? ""))) return;
    const timer = window.setInterval(() => {
      loadProjects().catch((reason: unknown) =>
        setApiError(reason instanceof Error ? reason.message : "Could not refresh projects"),
      );
    }, 2500);
    return () => window.clearInterval(timer);
  }, [projects, loadProjects]);

  useEffect(() => {
    if (!lighthouseReports.some((report) => ["pending", "processing"].includes(report.status))) return;
    const timer = window.setInterval(() => {
      loadLighthouseHistory().catch((reason: unknown) =>
        setLighthouseError(reason instanceof Error ? reason.message : "Could not refresh Lighthouse history"),
      );
    }, 2500);
    return () => window.clearInterval(timer);
  }, [lighthouseReports, loadLighthouseHistory]);

  useEffect(() => {
    if (!activeAuditId || !["QUEUED", "RUNNING"].includes(activeAuditStatus ?? "")) return;
    const timer = window.setInterval(() => {
      request<Audit>(`/audits/${activeAuditId}`)
        .then((audit) => {
          setAuditDetail(audit);
          return request<AuditHistoryItem[]>(`/projects/${audit.project.id}/audits`);
        })
        .then(setAuditHistory)
        .catch((reason: unknown) =>
          setApiError(reason instanceof Error ? reason.message : "Could not refresh audit"),
        );
    }, 2000);
    return () => window.clearInterval(timer);
  }, [activeAuditId, activeAuditStatus]);

  async function startAudit(projectId: string) {
    setApiError("");
    try {
      await request(`/projects/${projectId}/audits`, { method: "POST" });
      await loadProjects();
    } catch (reason) {
      setApiError(reason instanceof Error ? reason.message : "Could not start audit");
    }
  }

  async function startLighthouseAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const project = projects.find(
      (item) => item.id === (lighthouseProjectId || projects[0]?.id),
    );
    if (!project) {
      setLighthouseError("Add a website to your workspace before starting a Lighthouse analysis.");
      return;
    }

    setLighthouseSubmitting(true);
    setLighthouseError("");
    try {
      const report = await request<LighthouseReport>("/lighthouse/analyze", {
        method: "POST",
        body: JSON.stringify({ url: project.domain, device: lighthouseDevice }),
      });
      setLighthouseReports((current) =>
        [report, ...current.filter((item) => item.id !== report.id)].slice(0, 20),
      );
      setSelectedLighthouseId(report.id);
    } catch (reason) {
      setLighthouseError(reason instanceof Error ? reason.message : "Could not start Lighthouse analysis");
    } finally {
      setLighthouseSubmitting(false);
    }
  }

  async function refreshLighthouseHistory() {
    setLighthouseLoading(true);
    try {
      await loadLighthouseHistory();
      setLighthouseError("");
    } catch (reason) {
      setLighthouseError(reason instanceof Error ? reason.message : "Could not load Lighthouse history");
    } finally {
      setLighthouseLoading(false);
    }
  }

  async function openAudit(auditId: string) {
    setAuditDetail(null);
    setAuditLoading(true);
    setApiError("");
    try {
      const detail = await request<Audit>(`/audits/${auditId}`);
      setAuditDetail(detail);
      setAuditHistory(await request<AuditHistoryItem[]>(`/projects/${detail.project.id}/audits`));
    } catch (reason) {
      setApiError(reason instanceof Error ? reason.message : "Could not load audit");
    } finally {
      setAuditLoading(false);
    }
  }

  async function updateIssue(issueId: string, status: string) {
    if (!auditDetail) return;
    try {
      await request(`/audits/${auditDetail.id}/issues/${issueId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setAuditDetail(await request<Audit>(`/audits/${auditDetail.id}`));
    } catch (reason) {
      setApiError(reason instanceof Error ? reason.message : "Could not update finding");
    }
  }

  async function addProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setApiError("");
    try {
      await request(editingProjectId ? `/projects/${editingProjectId}` : "/projects", {
        method: editingProjectId ? "PATCH" : "POST",
        body: JSON.stringify({ name: projectName, domain }),
      });
      setProjectName("");
      setDomain("");
      setEditingProjectId(null);
      setShowForm(false);
      await loadProjects();
    } catch (reason) {
      setApiError(reason instanceof Error ? reason.message : "Could not add website");
    } finally {
      setSaving(false);
    }
  }

  function editProject(project: Project) {
    setEditingProjectId(project.id);
    setProjectName(project.name);
    setDomain(project.domain);
    setShowForm(true);
  }

  async function updateSchedule(project: Project, enabled: boolean, intervalMinutes = project.auditIntervalMinutes) {
    setApiError("");
    setScheduleBusyProjectId(project.id);
    setProjects((current) => current.map((item) => item.id === project.id
      ? { ...item, scheduleEnabled: enabled, auditIntervalMinutes: intervalMinutes }
      : item));
    try {
      await request(`/projects/${project.id}/schedule`, {
        method: "PATCH",
        body: JSON.stringify({ enabled, intervalMinutes }),
      });
    } catch (reason) {
      setProjects((current) => current.map((item) => item.id === project.id
        ? { ...item, scheduleEnabled: project.scheduleEnabled, auditIntervalMinutes: project.auditIntervalMinutes }
        : item));
      setApiError(reason instanceof Error ? reason.message : "Could not update audit schedule");
      setScheduleBusyProjectId(null);
      return;
    }
    setScheduleBusyProjectId(null);
    try {
      await loadProjects();
    } catch (reason) {
      setApiError(reason instanceof Error ? reason.message : "Schedule saved, but project details could not refresh");
    }
  }

  async function choosePlan(plan: Exclude<PlanName, "FREE">) {
    setBillingBusy(true);
    setBillingError("");
    try {
      const checkout = await request<{ checkoutId: string }>("/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ plan }),
      });
      await request("/billing/mock/pay", {
        method: "POST",
        body: JSON.stringify({ checkoutId: checkout.checkoutId }),
      });
      await Promise.all([loadBilling(), loadProjects()]);
    } catch (reason) {
      setBillingError(reason instanceof Error ? reason.message : "Could not change plan");
    } finally {
      setBillingBusy(false);
    }
  }

  async function cancelSubscription() {
    setBillingBusy(true);
    setBillingError("");
    try {
      await request("/billing/cancel", { method: "POST" });
      await loadBilling();
    } catch (reason) {
      setBillingError(reason instanceof Error ? reason.message : "Could not cancel subscription");
    } finally {
      setBillingBusy(false);
    }
  }

  async function setAccountDisabled(account: AdminUser) {
    setAdminBusyUserId(account.id);
    setAdminError("");
    try {
      await request(`/admin/users/${account.id}`, {
        method: "PATCH",
        body: JSON.stringify({ disabled: !account.disabled }),
      });
      await loadAdminUsers();
    } catch (reason) {
      setAdminError(reason instanceof Error ? reason.message : "Could not update account");
    } finally {
      setAdminBusyUserId(null);
    }
  }

  async function removeProject(projectId: string) {
    if (!window.confirm("Remove this website and its audit history?")) return;
    try {
      await request(`/projects/${projectId}`, { method: "DELETE" });
      await loadProjects();
    } catch (reason) {
      setApiError(reason instanceof Error ? reason.message : "Could not remove website");
    }
  }

  function closeProjectForm() {
    setShowForm(false);
    setEditingProjectId(null);
    setProjectName("");
    setDomain("");
  }

  async function signOut() {
    try {
      await request("/auth/logout", { method: "POST" });
      setUser(null);
      setProjects([]);
      setBilling(null);
      setAdminUsers([]);
      setLighthouseReports([]);
      setSelectedLighthouseId(null);
    } catch (reason) {
      setApiError(reason instanceof Error ? reason.message : "Could not sign out");
    }
  }

  const visibleProjects = projects.filter((project) =>
    `${project.name} ${project.domain}`.toLowerCase().includes(search.toLowerCase()),
  );
  const auditCount = projects.reduce((total, project) => total + project._count.audits, 0);
  const selectedLighthouseReport = lighthouseReports.find(
    (report) => report.id === selectedLighthouseId,
  );
  const planOptions = billing ? Object.entries(billing.catalog) as [PlanName, PlanLimits][] : [];

  if (loading) {
    return <main className="loading-screen"><div className="loader" /><span>Loading your workspace</span></main>;
  }
  if (!user) return <AuthScreen onAuthenticated={(currentUser) => {
    setUser(currentUser);
    request<Project[]>("/projects").then(setProjects).catch((reason: unknown) =>
      setApiError(reason instanceof Error ? reason.message : "Could not load projects"),
    );
    loadLighthouseHistory().catch((reason: unknown) =>
      setLighthouseError(reason instanceof Error ? reason.message : "Could not load Lighthouse history"),
    );
    loadBilling().catch((reason: unknown) =>
      setBillingError(reason instanceof Error ? reason.message : "Could not load plan details"),
    );
    if (currentUser.role === "ADMIN") void loadAdminUsers();
  }} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="workspace-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <a className="nav-item active" href="#overview"><Icon name="grid" /> Overview</a>
          <a className="nav-item" href="#websites"><Icon name="globe" /> Websites <span className="nav-count">{projects.length}</span></a>
          <a className="nav-item" href="#activity"><Icon name="chart" /> Audit activity</a>
          <a className="nav-item" href="#lighthouse"><Icon name="chart" /> Lighthouse</a>
          <a className="nav-item" href="#billing"><Icon name="settings" /> Plan &amp; billing</a>
          {user.role === "ADMIN" && <a className="nav-item" href="#admin"><Icon name="settings" /> Admin</a>}
        </nav>
        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-icon"><Icon name="chart" size={16} /></div>
            <strong>{billing ? `${billing.limits.name} plan` : "Plan details"}</strong>
            <span>{billing ? `${projects.length} of ${billing.limits.maxWebsites ?? "unlimited"} websites · ${billing.limits.aiSuggestions ? "AI suggestions included" : "No AI suggestions"}` : "Loading your current plan…"}</span>
            <button onClick={() => document.getElementById("billing")?.scrollIntoView({ behavior: "smooth" })}>Manage plan <Icon name="arrow" size={14} /></button>
          </div>
          <div className="profile">
            <div className="avatar">{user.email.slice(0, 1).toUpperCase()}</div>
            <div className="profile-copy"><strong>{user.email.split("@")[0]}</strong><span>{user.email}</span></div>
            <button className="icon-button" aria-label="Sign out" title="Sign out" onClick={signOut}><Icon name="logout" /></button>
          </div>
        </div>
      </aside>

      <main className="main-content" id="overview">
        <header className="topbar">
          <div className="breadcrumb">Workspace <Icon name="chevron" size={14} /> <strong>Overview</strong></div>
          <div className="topbar-right"><span className={`status-dot ${apiOnline === false ? "offline" : ""}`} /> {apiOnline === null ? "Connecting to API" : apiOnline ? "API connected" : "API unavailable"} <span className="topbar-divider" /><span className="user-email">{user.email}</span></div>
        </header>
        <section className="page-content">
          <div className="page-heading">
            <div><p className="eyebrow">YOUR WORKSPACE</p><h1>Overview</h1><p className="page-subtitle">A clear view of the websites you’re keeping an eye on.</p></div>
            <button className="button button-primary" onClick={() => setShowForm(true)}><Icon name="plus" /> Add website</button>
          </div>

          {apiError && <div className="notice-error" role="alert">{apiError}<button onClick={() => setApiError("")} aria-label="Dismiss">×</button></div>}

          <div className="stats-grid">
            <div className="stat-card"><div className="stat-heading"><span>Websites</span><span className="stat-icon violet"><Icon name="globe" /></span></div><div className="stat-value">{projects.length}</div><div className="stat-foot">in your workspace</div></div>
            <div className="stat-card"><div className="stat-heading"><span>Total audits</span><span className="stat-icon blue"><Icon name="chart" /></span></div><div className="stat-value">{auditCount}</div><div className="stat-foot">across all websites</div></div>
            <div className="stat-card"><div className="stat-heading"><span>Average site health</span><span className="stat-icon green"><Icon name="arrow" /></span></div><div className="stat-value muted-value">—</div><div className="stat-foot">available after your first audit</div></div>
            <div className="stat-card"><div className="stat-heading"><span>Open issues</span><span className="stat-icon amber"><Icon name="clock" /></span></div><div className="stat-value muted-value">—</div><div className="stat-foot">available after your first audit</div></div>
          </div>

          <section className="section-card" id="websites">
            <div className="section-header">
              <div><h2>Your websites</h2><p>Manage the domains in your workspace.</p></div>
              <div className="table-actions">
                <label className="search-field"><Icon name="search" size={16} /><input placeholder="Search websites" aria-label="Search websites" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
                <button className="button button-secondary" onClick={() => setShowForm(true)}><Icon name="plus" /> Add website</button>
              </div>
            </div>
            {visibleProjects.length > 0 ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>WEBSITE</th><th>LAST AUDIT</th><th>AUDITS</th><th>HEALTH SCORE</th><th>SCHEDULE</th><th>ACTIONS</th></tr></thead>
                  <tbody>{visibleProjects.map((project) => {
                    const latestAudit = project.audits[0];
                    return <tr key={project.id}>
                      <td><div className="website-cell"><div className="site-avatar"><Icon name="globe" size={17} /></div><div><strong>{project.name}</strong><span>{project.domain}</span></div></div></td>
                      <td>{latestAudit ? <div className="audit-date">{new Date(latestAudit.createdAt).toLocaleDateString()}<span className={`audit-status status-${latestAudit.status.toLowerCase()}`}>{latestAudit.status.toLowerCase().replace("_", " ")}</span></div> : <span className="empty-label">Not audited yet</span>}</td>
                      <td><span className="audit-pill">{project._count.audits}</span></td>
                      <td>{latestAudit?.overallScore != null ? <span className="score-pill">{latestAudit.overallScore}</span> : <span className="empty-label">—</span>}</td>
                      <td><div className="schedule-controls">
                        <label className="schedule-toggle"><input type="checkbox" checked={project.scheduleEnabled} disabled={scheduleBusyProjectId === project.id} onChange={(event) => updateSchedule(project, event.target.checked)} /><span>{scheduleBusyProjectId === project.id ? "Saving…" : project.scheduleEnabled ? "On" : "Paused"}</span></label>
                        <select aria-label={`Audit interval for ${project.name}`} value={project.auditIntervalMinutes} disabled={scheduleBusyProjectId === project.id} onChange={(event) => updateSchedule(project, project.scheduleEnabled, Number(event.target.value))}>
                          {([15, 60, 1440] as const).filter((minutes) => minutes >= (billing?.limits.minimumIntervalMinutes ?? 1440)).map((minutes) => <option key={minutes} value={minutes}>{minutes === 1440 ? "Daily" : `Every ${minutes} min`}</option>)}
                        </select>
                      </div></td>
                      <td><div className="row-actions">
                        {latestAudit && <button className="text-action" onClick={() => openAudit(latestAudit.id)}>View</button>}
                        <button className="text-action primary-action" disabled={latestAudit?.status === "RUNNING" || latestAudit?.status === "QUEUED"} onClick={() => startAudit(project.id)}>{latestAudit?.status === "RUNNING" || latestAudit?.status === "QUEUED" ? "Running…" : "Run audit"}</button>
                        <button className="text-action" onClick={() => editProject(project)}>Edit</button>
                        <button className="row-action row-action-remove" onClick={() => removeProject(project.id)} aria-label={`Remove ${project.name}`} title="Remove website and audit history"><Icon name="trash" size={16} /></button>
                      </div></td>
                    </tr>;
                  })}</tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-illustration"><div className="empty-orbit orbit-one" /><div className="empty-orbit orbit-two" /><div className="empty-globe"><Icon name="globe" size={28} /></div><span className="spark spark-one">✦</span><span className="spark spark-two">✦</span></div>
                <h3>{projects.length === 0 ? "Your workspace starts here" : "No websites match that search"}</h3>
                <p>{projects.length === 0 ? "Add a website, then run a safe homepage audit to identify its first SEO and configuration findings." : "Try searching with a different name or domain."}</p>
                {projects.length === 0 && <button className="button button-primary" onClick={() => setShowForm(true)}><Icon name="plus" /> Add your first website</button>}
              </div>
            )}
            <div className="table-footer"><span>Showing {visibleProjects.length} of {projects.length} websites</span><span>Project data is private to your account</span></div>
          </section>

          <section className="activity-section" id="activity">
            <div className="activity-heading"><div><h2>Recent activity</h2><p>Latest persisted audit status for each website.</p></div></div>
            {projects.some((project) => project.audits.length > 0) ? <div className="activity-list">
              {projects.filter((project) => project.audits.length > 0).slice(0, 5).map((project) => {
                const audit = project.audits[0];
                return <div className="activity-row" key={audit.id}>
                  <div className="activity-mark"><Icon name={audit.status === "COMPLETED" ? "chart" : "clock"} /></div>
                  <div className="activity-copy"><strong>{project.name}</strong><span>{audit._count.pages} page(s) · {audit._count.issues} finding(s)</span></div>
                  <span className={`audit-status status-${audit.status.toLowerCase()}`}>{audit.status.toLowerCase().replace("_", " ")}</span>
                  <button className="text-action" onClick={() => openAudit(audit.id)}>Details</button>
                </div>;
              })}
            </div> : <div className="activity-empty"><div className="activity-mark"><Icon name="clock" /></div><span>No activity yet</span><p>Start a homepage audit to see its real status and findings here.</p></div>}
          </section>
          <section className="section-card billing-section" id="billing">
            <div className="section-header">
              <div><h2>Plan and billing</h2><p>Manage website limits, audit frequency, and AI suggestions.</p></div>
              {billing && <span className="audit-status status-completed">{billing.limits.name} plan</span>}
            </div>
            {billingError && <div className="notice-error inline-notice" role="alert">{billingError}<button onClick={() => setBillingError("")} aria-label="Dismiss billing error">×</button></div>}
            {!billing ? <div className="audit-loading"><div className="loader" /> Loading plan details</div> : <>
              <div className="billing-current">
                <div><strong>Current subscription</strong><span>{billing.subscriptionStatus.toLowerCase().replace("_", " ")}{billing.subscriptionEndsAt ? ` · through ${new Date(billing.subscriptionEndsAt).toLocaleDateString()}` : ""}</span></div>
                <div className="billing-current-limits"><span>{projects.length} / {billing.limits.maxWebsites ?? "∞"} websites</span><span>{billing.limits.minimumIntervalMinutes >= 1440 ? "Daily minimum" : `${billing.limits.minimumIntervalMinutes}-minute minimum`}</span><span>{billing.limits.aiSuggestions ? "AI suggestions enabled" : "AI suggestions not included"}</span></div>
                {billing.plan !== "FREE" && billing.subscriptionStatus !== "CANCELLED" && <button className="button button-secondary" disabled={billingBusy} onClick={cancelSubscription}>{billingBusy ? "Updating…" : "Cancel at period end"}</button>}
              </div>
              <p className="mock-billing-note">Assessment mode: checkout is simulated. The “Choose plan” button creates a mock payment; no card or real payment is used.</p>
              <div className="plan-grid">
                {planOptions.map(([tier, limits]) => <article className={`plan-option ${billing.plan === tier ? "plan-option-current" : ""}`} key={tier}>
                  <div className="plan-option-heading"><h3>{limits.name}</h3>{billing.plan === tier && <span>Current</span>}</div>
                  <p>{limits.maxWebsites === null ? "Unlimited websites" : `Up to ${limits.maxWebsites} website${limits.maxWebsites === 1 ? "" : "s"}`}</p>
                  <ul><li>Scheduled audits at least every {limits.minimumIntervalMinutes >= 1440 ? "24 hours" : `${limits.minimumIntervalMinutes} minutes`}</li><li>{limits.aiSuggestions ? "AI audit suggestions" : "Structured audit reports"}</li><li>{limits.priority > 0 ? `Queue priority ${limits.priority}` : "Standard queue priority"}</li></ul>
                  {tier === "FREE" ? <span className="plan-option-note">{billing.plan === "FREE" ? "Your account is on this plan." : "Cancel your paid plan to return to Free at period end."}</span> : <button className={billing.plan === tier ? "button button-secondary" : "button button-primary"} disabled={billingBusy || billing.plan === tier} onClick={() => choosePlan(tier)}>{billingBusy ? "Updating…" : billing.plan === tier ? "Current plan" : "Choose plan · mock pay"}</button>}
                </article>)}
              </div>
            </>}
          </section>
          {user.role === "ADMIN" && <section className="section-card admin-section" id="admin">
            <div className="section-header"><div><h2>Admin accounts</h2><p>Review accounts and disable access when necessary.</p></div><button className="button button-secondary" onClick={() => void loadAdminUsers()} disabled={adminLoading}>{adminLoading ? "Refreshing…" : "Refresh"}</button></div>
            {adminError && <div className="notice-error inline-notice" role="alert">{adminError}<button onClick={() => setAdminError("")} aria-label="Dismiss admin error">×</button></div>}
            {adminLoading && adminUsers.length === 0 ? <div className="audit-loading"><div className="loader" /> Loading accounts</div> : adminUsers.length === 0 ? <div className="admin-empty">No accounts found.</div> : <div className="table-wrap">
              <table><thead><tr><th>ACCOUNT</th><th>ROLE</th><th>PLAN</th><th>WEBSITES</th><th>CREATED</th><th>STATUS</th><th>ACTION</th></tr></thead>
                <tbody>{adminUsers.map((account) => <tr key={account.id}>
                  <td>{account.email}</td><td>{account.role.toLowerCase()}</td><td>{account.plan.toLowerCase()}</td><td>{account._count.projects}</td><td>{new Date(account.createdAt).toLocaleDateString()}</td>
                  <td><span className={`audit-status ${account.disabled ? "status-failed" : "status-completed"}`}>{account.disabled ? "disabled" : "active"}</span></td>
                  <td><button className="text-action" disabled={account.id === user.id || adminBusyUserId === account.id} onClick={() => setAccountDisabled(account)}>{adminBusyUserId === account.id ? "Updating…" : account.disabled ? "Enable" : "Disable"}</button></td>
                </tr>)}</tbody>
              </table>
            </div>}
          </section>}
          <section className="section-card lighthouse-section" id="lighthouse">
            <div className="section-header lighthouse-header">
              <div><h2>Lighthouse analysis</h2><p>Run a real mobile or desktop performance audit and review saved reports.</p></div>
              <button className="button button-secondary" onClick={refreshLighthouseHistory} disabled={lighthouseLoading}>
                {lighthouseLoading ? "Refreshing…" : "Refresh"}
              </button>
            </div>
            <div className="lighthouse-setup-note">
              Scans require an authorized domain in your project and backend allowlist, plus Redis and Chrome. No API key is needed for Lighthouse.
            </div>
            {lighthouseError && <div className="notice-error lighthouse-notice" role="alert">{lighthouseError}<button onClick={() => setLighthouseError("")} aria-label="Dismiss Lighthouse error">×</button></div>}
            <form className="lighthouse-form" onSubmit={startLighthouseAnalysis}>
              <label>
                Website
                <select
                  required
                  value={lighthouseProjectId || projects[0]?.id || ""}
                  onChange={(event) => setLighthouseProjectId(event.target.value)}
                  disabled={projects.length === 0 || lighthouseSubmitting}
                >
                  {projects.length === 0 && <option value="">Add a website first</option>}
                  {projects.map((project) => <option key={project.id} value={project.id}>{project.name} · {project.domain}</option>)}
                </select>
              </label>
              <label>
                Device
                <select value={lighthouseDevice} onChange={(event) => setLighthouseDevice(event.target.value === "desktop" ? "desktop" : "mobile")} disabled={lighthouseSubmitting}>
                  <option value="mobile">Mobile</option>
                  <option value="desktop">Desktop</option>
                </select>
              </label>
              <button className="button button-primary" disabled={projects.length === 0 || lighthouseSubmitting}>
                {lighthouseSubmitting ? "Queueing…" : "Run Lighthouse"}
              </button>
            </form>
            <div className="lighthouse-history">
              <div className="lighthouse-history-heading"><strong>Recent reports</strong><span>Latest 20 analyses</span></div>
              {lighthouseReports.length === 0 ? (
                <div className="lighthouse-empty">No Lighthouse reports yet. Select a website above to start one.</div>
              ) : (
                <div className="lighthouse-report-list">
                  {lighthouseReports.map((report) => (
                    <article className="lighthouse-report" key={report.id}>
                      <div className="lighthouse-report-main">
                        <div className="lighthouse-report-copy">
                          <strong>{report.url}</strong>
                          <span>{report.device} · {new Date(report.createdAt).toLocaleString()}</span>
                        </div>
                        <span className={`audit-status status-${report.status === "completed" ? "completed" : report.status === "failed" ? "failed" : "queued"}`}>{report.status}</span>
                        {report.status === "pending" || report.status === "processing" ? (
                          <span className="lighthouse-progress">{report.progress}%</span>
                        ) : report.scores.performance !== null ? (
                          <span className="score-pill">{report.scores.performance}</span>
                        ) : null}
                        {report.status === "completed" && (
                          <button
                            className="text-action"
                            aria-expanded={selectedLighthouseId === report.id}
                            onClick={() => setSelectedLighthouseId(selectedLighthouseId === report.id ? null : report.id)}
                          >
                            {selectedLighthouseId === report.id ? "Hide report" : "View report"}
                          </button>
                        )}
                      </div>
                      {report.status === "pending" || report.status === "processing" ? (
                        <div className="lighthouse-progress-track"><span style={{ width: `${Math.min(100, Math.max(0, report.progress))}%` }} /></div>
                      ) : report.status === "failed" ? (
                        <p className="lighthouse-error">{report.errorMessage ?? "Analysis failed. Check backend configuration and logs."}</p>
                      ) : null}
                      {selectedLighthouseReport?.id === report.id && report.metrics && (
                        <div className="lighthouse-result">
                          <div className="lighthouse-scores">
                            {([
                              ["Performance", report.scores.performance],
                              ["Accessibility", report.scores.accessibility],
                              ["Best practices", report.scores.bestPractices],
                              ["SEO", report.scores.seo],
                            ] as const).map(([label, score]) => (
                              <div className="lighthouse-score" key={label}>
                                <span>{label}</span><strong>{score === null ? "—" : score}</strong>
                              </div>
                            ))}
                          </div>
                          <div className="lighthouse-metrics">
                            {([
                              ["First contentful paint", report.metrics.fcp],
                              ["Largest contentful paint", report.metrics.lcp],
                              ["Speed index", report.metrics.speedIndex],
                              ["Total blocking time", report.metrics.tbt],
                              ["Cumulative layout shift", report.metrics.cls],
                              ["Time to interactive", report.metrics.tti],
                              ["Time to first byte", report.metrics.ttfb],
                            ] as const).map(([label, metric]) => (
                              <div key={label}><span>{label}</span><strong>{metric.displayValue ?? "Not available"}</strong></div>
                            ))}
                          </div>
                          {report.recommendations && (
                            <div className="lighthouse-recommendations">
                              <strong>AI recommendations · {report.recommendations.model}</strong>
                              <p>{report.recommendations.summary}</p>
                              {report.recommendations.recommendations.length > 0 && <ul>{report.recommendations.recommendations.map((item, index) => <li key={`${report.id}-${index}`}>{item}</li>)}</ul>}
                            </div>
                          )}
                          <div className="lighthouse-audits">
                            <strong>Needs attention</strong>
                            {report.audits?.filter((audit) => audit.score !== null && audit.score < 100).slice(0, 8).map((audit) => (
                              <div className="lighthouse-audit" key={audit.id}>
                                <span>{audit.title}</span><strong>{audit.displayValue ?? `${audit.score}/100`}</strong>
                              </div>
                            ))}
                            {report.audits?.every((audit) => audit.score === null || audit.score >= 100) && <p>No scored audits need attention.</p>}
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
          <footer className="page-footer"><span>SiteAudit Pro</span><span>Website health, made clear.</span></footer>
        </section>
      </main>

      {showForm && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeProjectForm(); }}>
        <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <button className="modal-close" onClick={closeProjectForm} aria-label="Close dialog">×</button>
          <div className="modal-icon"><Icon name="globe" size={21} /></div>
          <p className="eyebrow">PROJECT SETUP</p>
          <h2 id="modal-title">{editingProjectId ? "Edit website" : "Add a website"}</h2>
          <p className="modal-copy">{editingProjectId ? "Update the project name or public homepage URL." : "Save a website to your workspace. Use its public homepage URL."}</p>
          <form onSubmit={addProject} className="project-form">
            <label htmlFor="project-name">Project name</label>
            <input id="project-name" placeholder="e.g. Acme Store" required maxLength={80} value={projectName} onChange={(event) => setProjectName(event.target.value)} />
            <label htmlFor="project-domain">Website URL</label>
            <input id="project-domain" type="url" placeholder="https://example.com" required value={domain} onChange={(event) => setDomain(event.target.value)} />
            {apiError && <p className="form-error" role="alert">{apiError}</p>}
            <div className="modal-actions"><button type="button" className="button button-secondary" onClick={closeProjectForm}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : editingProjectId ? "Save changes" : "Save website"}</button></div>
          </form>
        </section>
      </div>}
      {(auditLoading || auditDetail) && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuditDetail(null); }}>
        <section className="audit-modal" role="dialog" aria-modal="true" aria-labelledby="audit-modal-title">
          <button className="modal-close" onClick={() => setAuditDetail(null)} aria-label="Close dialog">×</button>
          {auditLoading && !auditDetail ? <div className="audit-loading"><div className="loader" /> Loading audit details</div> : auditDetail && <>
            <p className="eyebrow">HOMEPAGE AUDIT</p>
            <h2 id="audit-modal-title">{auditDetail.project.name}</h2>
            <p className="modal-copy">{auditDetail.project.domain} · {new Date(auditDetail.createdAt).toLocaleString()}</p>
            <div className="audit-summary"><span className={`audit-status status-${auditDetail.status.toLowerCase()}`}>{auditDetail.status.toLowerCase().replace("_", " ")}</span><span>{auditDetail.pages.length} page(s)</span><span>{auditDetail.issues.length} finding(s)</span><span>Score {auditDetail.overallScore ?? "pending"}</span></div>
            {auditDetail.error && <div className="notice-error audit-error">{auditDetail.error}</div>}
            {auditDetail.scoreBreakdown && <div className="audit-score-breakdown">{Object.entries(auditDetail.scoreBreakdown.categories).map(([category, score]) => <div key={category}><span>{category.replace(/([A-Z])/g, " $1").trim()}</span><strong>{score}</strong></div>)}</div>}
            <section className="audit-history">
              <div className="lighthouse-history-heading"><strong>Run history</strong><span>{auditHistory.length} run(s)</span></div>
              {auditHistory.length === 0 ? <p className="empty-label">No saved runs yet.</p> : auditHistory.map((run) => <button className="audit-history-row" key={run.id} onClick={() => openAudit(run.id)}>
                <span>{new Date(run.createdAt).toLocaleString()}</span><span className={`audit-status status-${run.status.toLowerCase()}`}>{run.status.toLowerCase().replace("_", " ")}</span><span>{run.overallScore ?? "—"}</span><span>{run._count.pages} page(s) · {run._count.issues} finding(s)</span>
              </button>)}
            </section>
            {auditDetail.status === "COMPLETED" && <section className="performance-analysis">
              <div className="performance-analysis-heading">
                <div><h3>AI homepage performance analysis</h3><span>Based on homepage response timing, HTML size, and detected findings. Not a Lighthouse test.</span></div>
                {auditDetail.performanceAnalysis?.status === "complete" && <span className="analysis-model">{auditDetail.performanceAnalysis.model}</span>}
              </div>
              {auditDetail.performanceAnalysis?.status === "complete" ? <>
                <div className="performance-metrics"><span><strong>Response time</strong>{auditDetail.performanceAnalysis.responseTimeMs} ms</span><span><strong>HTML size</strong>{formatBytes(auditDetail.performanceAnalysis.htmlBytes)}</span></div>
                <p>{auditDetail.performanceAnalysis.summary}</p>
                {auditDetail.performanceAnalysis.recommendations.length > 0 && <div className="analysis-recommendations"><strong>Suggested improvements</strong><ul>{auditDetail.performanceAnalysis.recommendations.map((recommendation, index) => <li key={`${index}-${recommendation}`}>{recommendation}</li>)}</ul></div>}
              </> : <p className={auditDetail.performanceAnalysis?.status === "failed" ? "analysis-warning" : ""}>{auditDetail.performanceAnalysis?.message ?? "No AI result was stored for this earlier audit. Run a new audit to generate one."}</p>}
            </section>}
            {auditDetail.status === "RUNNING" || auditDetail.status === "QUEUED" ? <div className="audit-running"><div className="loader" /> Checking the homepage and preparing its performance analysis…</div> : auditDetail.issues.length === 0 && auditDetail.status === "COMPLETED" ? <div className="audit-empty">No findings were detected by the available homepage checks.</div> : null}
            <div className="issue-list">{auditDetail.issues.map((issue) => <article className="issue-card" key={issue.id}>
              <div className="issue-top"><span className={`severity severity-${issue.severity.toLowerCase()}`}>{issue.severity}</span><span className="issue-category">{issue.category}</span><select aria-label={`Status for ${issue.title}`} value={issue.status} onChange={(event) => updateIssue(issue.id, event.target.value)}><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="FIXED">Fixed</option><option value="IGNORED">Ignored</option></select></div>
              <h3>{issue.title}</h3><p>{issue.description}</p>
              <div className="issue-values"><span><strong>Observed</strong>{issue.actualValue ?? "Not present"}</span><span><strong>Expected</strong>{issue.expectedValue ?? "—"}</span></div>
              {issue.recommendation && <div className="issue-recommendation"><strong>Suggested action</strong>{issue.recommendation}</div>}
              <details className="issue-evidence"><summary>Evidence</summary><pre>{JSON.stringify(issue.evidence, null, 2)}</pre><a href={issue.affectedUrl} target="_blank" rel="noreferrer">{issue.affectedUrl}</a></details>
            </article>)}</div>
          </>}
        </section>
      </div>}
    </div>
  );
}
