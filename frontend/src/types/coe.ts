export type AuthUser = {
  id: number | string;
  full_name: string;
  institutional_id: string;
  email: string;
  phone: string;
  department: string;
  role: string;
  academic_year?: string;
  designation?: string;
  programme_track?: string;
  area_of_interest?: string;
  technical_skills?: string;
  is_active?: boolean;
  is_approved?: boolean;
  email_verified?: boolean;
};

export type TrackingStep = {
  key: string;
  label: string;
  description: string;
  state: 'done' | 'active' | 'pending' | 'rejected';
  timestamp?: string | null;
};

export type TimelineEvent = {
  id?: number | string;
  stage_key?: string;
  stageKey?: string;
  stage_title?: string;
  stageTitle?: string;
  description: string;
  actor_email?: string | null;
  actorEmail?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
};

export type ProgrammeApplication = {
  id?: number | string;
  application_id: string;
  reference: string;
  kind: string;
  title: string;
  full_name?: string;
  institutional_id?: string;
  email?: string;
  phone?: string;
  department?: string;
  role?: string;
  academic_year?: string;
  designation?: string;
  programme_track?: string;
  area_of_interest?: string;
  technical_skills?: string;
  email_verified?: boolean;
  status: string;
  status_summary?: string;
  remarks?: string;
  admin_remarks?: string | null;
  confirmation_email_sent?: boolean;
  approval_email_sent?: boolean;
  reviewed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  steps?: TrackingStep[];
  timeline?: TimelineEvent[];
};
