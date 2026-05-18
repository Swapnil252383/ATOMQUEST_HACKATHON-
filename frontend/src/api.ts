const API = '/api';

function headers() {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, { ...options, headers: { ...headers(), ...options?.headers } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request<User>('/auth/me'),
  cycleStatus: () => request<CycleStatus>('/goals/cycle-status'),
  thrustAreas: () => request<ThrustArea[]>('/goals/thrust-areas'),
  mySheet: (year?: number, quarter?: string) =>
    request<SheetResponse>(`/goals/my-sheet?${new URLSearchParams({ ...(year && { year: String(year) }), ...(quarter && { quarter }) })}`),
  employeeSheet: (id: number, year?: number, quarter?: string) =>
    request<SheetResponse>(`/goals/sheet/${id}?${new URLSearchParams({ ...(year && { year: String(year) }), ...(quarter && { quarter }) })}`),
  saveGoals: (goals: GoalInput[], cycleYear?: number, draft?: boolean) =>
    request<SheetResponse>('/goals/my-sheet/goals', {
      method: 'PUT',
      body: JSON.stringify({ goals, cycleYear, draft }),
    }),
  submitSheet: (cycleYear?: number) =>
    request<{ message: string }>('/goals/my-sheet/submit', { method: 'POST', body: JSON.stringify({ cycleYear }) }),
  approveSheet: (id: number, goals?: GoalInput[]) =>
    request<{ message: string }>(`/goals/sheet/${id}/approve`, { method: 'POST', body: JSON.stringify({ goals }) }),
  returnSheet: (id: number, reason: string) =>
    request<{ message: string }>(`/goals/sheet/${id}/return`, { method: 'POST', body: JSON.stringify({ reason }) }),
  unlockSheet: (id: number) => request<{ message: string }>(`/goals/sheet/${id}/unlock`, { method: 'POST' }),
  updateAchievement: (goalId: number, data: AchievementInput) =>
    request<{ progress_score: number }>(`/goals/goal/${goalId}/achievement`, { method: 'PUT', body: JSON.stringify(data) }),
  checkIn: (goal_sheet_id: number, quarter: string, comment: string) =>
    request<{ message: string }>('/goals/check-in', { method: 'POST', body: JSON.stringify({ goal_sheet_id, quarter, comment }) }),
  team: (year?: number) => request<TeamMember[]>(`/goals/team?${year ? `year=${year}` : ''}`),
  employees: () => request<User[]>('/goals/employees'),
  sharedGoals: () => request<SharedGoal[]>('/shared-goals'),
  createSharedGoal: (data: CreateSharedGoalInput) =>
    request<{ message: string }>('/shared-goals', { method: 'POST', body: JSON.stringify(data) }),
  adminDashboard: (year?: number) => request<AdminDashboard>(`/admin/dashboard?${year ? `year=${year}` : ''}`),
  auditLogs: () => request<AuditLog[]>('/admin/audit-logs'),
  users: () => request<User[]>('/admin/users'),
  syncCycles: (year?: number) =>
    request<{ message: string }>('/admin/cycles/sync', { method: 'POST', body: JSON.stringify({ year }) }),
  exportReport: (year: number, format: 'csv' | 'xlsx') => {
    const token = localStorage.getItem('token');
    return fetch(`${API}/admin/report/achievement?year=${year}&format=${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
};

export interface User {
  id: number;
  email: string;
  name: string;
  role: 'employee' | 'manager' | 'admin';
  department?: string;
  managerId?: number;
}

export interface ThrustArea {
  id: number;
  name: string;
}

export interface Goal {
  id?: number;
  thrust_area_id?: number;
  thrust_area_name?: string;
  title: string;
  description?: string;
  uom: 'numeric' | 'percent' | 'timeline' | 'zero';
  uom_direction?: 'min' | 'max';
  target?: number | null;
  deadline?: string;
  weightage: number;
  is_shared?: boolean;
  shared_goal_id?: number;
  quarterlyUpdates?: QuarterlyUpdate[];
  latestUpdate?: QuarterlyUpdate;
}

export interface GoalInput extends Goal {}

export interface QuarterlyUpdate {
  quarter: string;
  actual_achievement?: number;
  completion_date?: string;
  progress_status: string;
  progress_score?: number;
}

export interface AchievementInput {
  quarter: string;
  actual_achievement?: number;
  completion_date?: string;
  progress_status: string;
}

export interface GoalSheet {
  id: number;
  employee_id: number;
  cycle_year: number;
  status: string;
  return_reason?: string;
  employee_name?: string;
}

export interface SheetResponse {
  sheet: GoalSheet;
  goals: Goal[];
  canEdit?: boolean;
}

export interface CycleStatus {
  phase: string;
  label: string;
  cycleYear: number;
  windows?: { phase: string; label: string; window_start: string; window_end: string }[];
  demoMode?: boolean;
}

export interface TeamMember {
  id: number;
  name: string;
  email: string;
  department?: string;
  sheet: GoalSheet | { status: string };
  checkIns: { quarter: string; created_at: string }[];
}

export interface SharedGoal {
  id: number;
  title: string;
  target: number;
  primary_owner_name: string;
}

export interface CreateSharedGoalInput {
  title: string;
  description?: string;
  thrust_area_id?: number;
  uom: string;
  uom_direction?: string;
  target?: number;
  deadline?: string;
  primary_owner_id: number;
  recipient_ids: number[];
}

export interface AdminDashboard {
  employees: number;
  goalSheetsSubmitted: number;
  goalSheetsApproved: number;
  completionRate: number;
  employeeStatus: { id: number; name: string; status: string; check_in_count: number }[];
}

export interface AuditLog {
  id: number;
  entity_type: string;
  action: string;
  field_name?: string;
  old_value?: string;
  new_value?: string;
  user_name: string;
  created_at: string;
}
