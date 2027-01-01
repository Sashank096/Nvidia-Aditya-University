import { getUrl } from 'aws-amplify/storage';
import api from './api';
import { getAmplifyDataClient, isAmplifyEnabled } from './amplifyClient';
import { listApplicationsAdmin } from './coeService';
import { OFFICIAL_REGISTRATION_COUNTS } from '../data/showcaseDefaults';
import type { AuthUser } from '../types/coe';

async function resolveStorageUrl(storageKey?: string | null): Promise<string> {
  if (!storageKey) return '';
  try {
    const res = await getUrl({ path: storageKey });
    return res.url.toString();
  } catch {
    return '';
  }
}

export async function fetchPublicShowcase() {
  if (!isAmplifyEnabled()) {
    const res = await api.get('/public/showcase');
    return res.data;
  }
  const client = getAmplifyDataClient();
  const [projectsRes, activitiesRes, announcementsRes, mediaRes] = await Promise.all([
    client.models.Project.list({ authMode: 'apiKey', limit: 30 }),
    client.models.Activity.list({ authMode: 'apiKey', limit: 50 }),
    client.models.Announcement.list({ authMode: 'apiKey', limit: 20 }),
    client.models.MediaItem.list({ authMode: 'apiKey', limit: 50 }),
  ]);

  const mediaRaw = (mediaRes.data || []).filter((m: any) => m.isPublished !== false);
  const media = await Promise.all(
    mediaRaw.map(async (m: any) => ({
      id: m.id,
      title: m.title,
      description: m.description || '',
      media_type: m.mediaType,
      source_kind: m.sourceKind,
      category: m.category || 'Centre Showcase',
      url: m.sourceKind === 'upload' ? await resolveStorageUrl(m.storageKey) : m.externalUrl || '',
      external_url: m.externalUrl,
      is_published: m.isPublished ?? true,
      created_at: m.createdAt,
    }))
  );

  const projects = (projectsRes.data || []).map((p: any) => ({
    id: p.id,
    title: p.title,
    domain: p.domain,
    technologies: p.technologies,
    status: p.status,
    owner_name: p.ownerName || 'CoE Team',
    faculty_guide: p.facultyGuide,
    github_url: p.githubUrl,
  }));

  const activities = (activitiesRes.data || [])
    .filter((a: any) => a.status === 'Published')
    .map((a: any) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      category: a.category,
      activity_date: a.activityDate,
      venue: a.venue,
      registrations: 0,
    }));

  const announcements = (announcementsRes.data || [])
    .filter((x: any) => x.isPublished && x.targetRole === 'All')
    .map((x: any) => ({
      id: x.id,
      title: x.title,
      body: x.body,
      target_role: x.targetRole,
      created_at: x.createdAt,
    }));

  return {
    stats: {
      ...OFFICIAL_REGISTRATION_COUNTS,
      total_projects: projects.length,
      total_activities: activities.length,
      total_videos: media.filter((m) => m.media_type === 'video').length,
      total_media: media.length,
    },
    departments: [],
    activities,
    announcements,
    projects,
    media,
  };
}

export async function fetchPortalBundle(user: AuthUser) {
  const admin = user.role === 'Admin';
  if (!isAmplifyEnabled()) {
    const rs = await Promise.all([
      api.get('/dashboard'),
      api.get('/projects'),
      api.get('/activities'),
      api.get('/gpu-requests'),
      api.get('/announcements'),
      api.get('/media'),
      admin ? api.get('/users') : api.get('/notifications'),
    ]);
    return {
      dash: rs[0].data,
      projects: rs[1].data,
      activities: rs[2].data,
      gpu: rs[3].data,
      ann: rs[4].data,
      media: rs[5].data,
      extra: rs[6].data,
    };
  }

  const client = getAmplifyDataClient();
  const [projectsRes, activitiesRes, regsRes, gpuRes, annRes, mediaRes, notifRes, apps] =
    await Promise.all([
      client.models.Project.list({ limit: 200 }),
      client.models.Activity.list({ limit: 200 }),
      client.models.ActivityRegistration.list({ limit: 500 }),
      client.models.GPURequest.list({ limit: 200 }),
      client.models.Announcement.list({ limit: 100 }),
      client.models.MediaItem.list({ limit: 100 }),
      admin ? Promise.resolve({ data: [] }) : client.models.Notification.list({ limit: 100 }),
      admin ? listApplicationsAdmin() : Promise.resolve([]),
    ]);

  const projects = (projectsRes.data || []).map((p: any) => ({
    id: p.id,
    title: p.title,
    problem_statement: p.problemStatement,
    description: p.description,
    domain: p.domain,
    technologies: p.technologies,
    team_members: p.teamMembers,
    faculty_guide: p.facultyGuide,
    github_url: p.githubUrl,
    expected_completion: p.expectedCompletion,
    status: p.status,
    review_remarks: p.reviewRemarks,
    owner_id: p.ownerSub,
    owner_name: p.ownerName || 'Member',
  }));

  const regs = regsRes.data || [];
  const activities = (activitiesRes.data || []).map((a: any) => ({
    id: a.id,
    title: a.title,
    description: a.description,
    category: a.category,
    activity_date: a.activityDate,
    activity_time: a.activityTime,
    venue: a.venue,
    status: a.status,
    registrations: regs.filter((r: any) => r.activityId === a.id).length,
    is_registered: regs.some((r: any) => r.activityId === a.id && r.userSub === String(user.id)),
  }));

  const gpu = (gpuRes.data || []).map((g: any) => ({
    id: g.id,
    project_name: g.projectName,
    purpose: g.purpose,
    gpu_requirement: g.gpuRequirement,
    workload: g.workload,
    duration: g.duration,
    faculty_guide: g.facultyGuide,
    remarks: g.remarks,
    status: g.status,
    admin_remarks: g.adminRemarks,
    created_at: g.createdAt,
  }));

  const ann = (annRes.data || [])
    .filter((x: any) => x.isPublished !== false)
    .map((x: any) => ({
      id: x.id,
      title: x.title,
      body: x.body,
      target_role: x.targetRole,
      created_at: x.createdAt,
    }));

  const media = await Promise.all(
    (mediaRes.data || [])
      .filter((m: any) => admin || m.isPublished !== false)
      .map(async (m: any) => ({
        id: m.id,
        title: m.title,
        description: m.description || '',
        media_type: m.mediaType,
        source_kind: m.sourceKind,
        category: m.category || 'Centre Showcase',
        url: m.sourceKind === 'upload' ? await resolveStorageUrl(m.storageKey) : m.externalUrl || '',
        external_url: m.externalUrl,
        is_published: m.isPublished ?? true,
        created_at: m.createdAt,
      }))
  );

  const notifications = (notifRes.data || []).map((n: any) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    is_read: n.isRead,
    created_at: n.createdAt,
  }));

  const dash = admin
    ? {
        total_users: apps.length,
        total_applications: apps.length,
        pending_applications: apps.filter((a) =>
          ['Received by Admin', 'Under Review', 'On Process'].includes(a.status)
        ).length,
        roles: {
          Student: apps.filter((a) => a.role === 'Student').length,
          Faculty: apps.filter((a) => a.role === 'Faculty').length,
          'Research Scholar': apps.filter((a) => a.role === 'Research Scholar').length,
        },
        total_projects: projects.length,
        total_activities: activities.length,
        total_gpu_requests: gpu.length,
        total_media: media.length,
        project_status: {},
        gpu_status: {},
        departments: [],
      }
    : {
        my_projects: projects.length,
        my_gpu_requests: gpu.length,
        activities: activities.length,
        registered_activities: activities.filter((a: any) => a.is_registered).length,
        unread_notifications: notifications.filter((n: any) => !n.is_read).length,
        videos_count: media.filter((m: any) => m.media_type === 'video').length,
      };

  const extra = admin
    ? apps.map((a) => ({
        id: a.application_id,
        full_name: a.full_name,
        institutional_id: a.institutional_id,
        email: a.email,
        department: a.department,
        role: a.role,
        is_active: true,
        is_approved: a.status === 'Approved',
      }))
    : notifications;

  return { dash, projects, activities, gpu, ann, media, extra };
}
