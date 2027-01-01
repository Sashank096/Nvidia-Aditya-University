import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Film,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Moon,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Sun,
  Trash2,
  UploadCloud,
  UserCircle,
  Users,
} from 'lucide-react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../services/api';
import Registrations from '../Registrations';
import { PartnerLockup } from '../components/BrandLogos';
import { MediaItem, MediaRenderer } from '../components/MediaPlayer';
import ApplicationTracker from '../components/ApplicationTracker';
import {
  changeAccountPassword,
  getMyApplication,
  listApplicationsAdmin,
  reviewApplicationAdmin,
  updateAccountProfile,
  validatePasswordPolicy,
} from '../services/coeService';
import { fetchPortalBundle } from '../services/portalDataService';
import type { AuthUser, ProgrammeApplication } from '../types/coe';

const RESEARCH_ROLES = ['Student', 'Faculty', 'Research Scholar'];

export default function PortalWorkspace({
  user,
  setUser,
  dark,
  setDark,
  onLogout,
}: {
  user: AuthUser;
  setUser: (u: AuthUser) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  onLogout: () => void;
}) {
  const admin = user.role === 'Admin';
  const [section, setSection] = useState(admin ? 'Applications' : 'Application Status');
  const [data, setData] = useState<any>({});
  const [applications, setApplications] = useState<ProgrammeApplication[]>([]);
  const [myApplication, setMyApplication] = useState<ProgrammeApplication | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState('');

  const nav = admin
    ? [
        ['Applications', ClipboardCheck],
        ['Overview', LayoutDashboard],
        ['Media & Videos', Film],
        ['Registrations', Users],
        ['Users', UserCircle],
        ['Projects', FolderKanban],
        ['Activities', CalendarDays],
        ['GPU Requests', Server],
        ['Announcements', Megaphone],
        ['Reports', Download],
        ['Profile & Security', KeyRound],
      ]
    : [
        ['Application Status', ClipboardCheck],
        ['Overview', LayoutDashboard],
        ['Centre Videos & Media', Film],
        ['My Projects', FolderKanban],
        ['Activities', CalendarDays],
        ['GPU Requests', Server],
        ['Announcements', Megaphone],
        ['Notifications', Bell],
        ['Profile & Security', KeyRound],
      ];

  useEffect(() => {
    Promise.all([
      fetchPortalBundle(user),
      admin ? listApplicationsAdmin() : getMyApplication(),
    ])
      .then(([bundle, appData]) => {
        setData(bundle);
        if (admin) {
          setApplications(Array.isArray(appData) ? appData : []);
        } else {
          setMyApplication((appData as ProgrammeApplication | null) || null);
        }
      })
      .catch(console.error);
  }, [refresh, admin, user.id]);

  const reload = () => setRefresh((x) => x + 1);

  return (
    <div className="app">
      <header className="top">
        <div className="top-left">
          <Link to="/" className="brand" title="Back to public showcase">
            <PartnerLockup compact />
          </Link>
          <Link to="/" className="pill-btn ghost small-pill">
            Public Showcase
          </Link>
        </div>

        <div className="top-actions">
          <button
            className="icon-btn"
            title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <span className="user-chip">
            {user.full_name} · {user.role}
          </span>
          <button className="icon-btn" onClick={onLogout} title="Logout">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <div className="shell">
        <aside className="sidebar">
          <div className="side-label">{admin ? 'ADMIN CONSOLE' : 'APPLICANT PORTAL'}</div>
          {nav.map(([name, Icon]: any) => (
            <button
              key={name}
              className={`nav-item ${section === name ? 'active' : ''}`}
              onClick={() => setSection(name)}
            >
              <Icon size={17} />
              {name}
            </button>
          ))}
          <div className="side-bottom">
            <ShieldCheck size={16} />
            <span>NVIDIA CoE · Aditya University</span>
          </div>
        </aside>

        <main className="content">
          <div className="page-head">
            <div>
              <div className="eyebrow">
                {admin ? 'CENTRE ADMINISTRATION' : `${user.department} · ${user.institutional_id}`}
              </div>
              <h1>
                {section === 'Overview'
                  ? `Welcome, ${user.full_name.split(' ')[0]}`
                  : section}
              </h1>
              <p className="muted">
                {admin
                  ? 'Manually review programme applications, send approval proof emails, and manage Centre workflows.'
                  : 'Track your NVIDIA CoE programme application status, review approval proof, and access Centre resources.'}
              </p>
            </div>
            <div className="head-actions">
              <span className="role-tag">{user.role}</span>
              <button className="secondary" onClick={reload}>
                Refresh
              </button>
            </div>
          </div>

          {section === 'Applications' && admin && (
            <AdminApplicationsPanel rows={applications} refresh={reload} />
          )}
          {section === 'Application Status' && !admin && (
            <div style={{ display: 'grid', gap: 16 }}>
              {myApplication ? (
                <ApplicationTracker app={myApplication} />
              ) : (
                <div className="panel">
                  <p className="muted">Loading your programme application status...</p>
                </div>
              )}
            </div>
          )}
          {section === 'Overview' && (
            <Overview
              data={data.dash || {}}
              admin={admin}
              onNavigate={setSection}
              myApplication={myApplication}
            />
          )}
          {section === 'Media & Videos' && admin && (
            <AdminMediaStudio media={data.media || []} refresh={reload} />
          )}
          {section === 'Centre Videos & Media' && !admin && (
            <StudentMediaLibrary media={data.media || []} />
          )}
          {section === 'Registrations' && admin && <Registrations />}
          {section === 'Users' && admin && (
            <UsersPanel
              rows={data.extra || []}
              search={search}
              setSearch={setSearch}
              refresh={reload}
            />
          )}
          {(section === 'Projects' || section === 'My Projects') && (
            <Projects
              rows={data.projects || []}
              admin={admin}
              refresh={reload}
            />
          )}
          {section === 'Activities' && (
            <Activities
              rows={data.activities || []}
              admin={admin}
              refresh={reload}
            />
          )}
          {section === 'GPU Requests' && (
            <GPU rows={data.gpu || []} admin={admin} refresh={reload} />
          )}
          {section === 'Announcements' && (
            <Announcements
              rows={data.ann || []}
              admin={admin}
              refresh={reload}
            />
          )}
          {section === 'Notifications' && !admin && (
            <Notifications rows={data.extra || []} refresh={reload} />
          )}
          {section === 'Profile & Security' && (
            <ProfilePanel user={user} setUser={setUser} />
          )}
          {section === 'Reports' && admin && <Reports />}
        </main>
      </div>

      <footer>
        <span>© {new Date().getFullYear()} NVIDIA Centre of Excellence · Aditya University</span>
        <span>Surampalem Campus · AI &amp; HPC Portal</span>
      </footer>
    </div>
  );
}

function Overview({
  data,
  admin,
  onNavigate,
  myApplication,
}: {
  data: any;
  admin: boolean;
  onNavigate: (s: string) => void;
  myApplication?: ProgrammeApplication | null;
}) {
  if (!admin) {
    const cards = [
      ['Application Status', myApplication?.status || 'Received by Admin', 'Application Status', myApplication?.application_id || 'Programme entry'],
      ['My Projects', data.my_projects || 0, 'My Projects', 'Submitted & active proposals'],
      ['My GPU Requests', data.my_gpu_requests || 0, 'GPU Requests', 'DGX B200 compute applications'],
      ['Centre Videos', data.videos_count || 0, 'Centre Videos & Media', 'Published training & tour videos'],
    ];
    return (
      <>
        <div className="stats-grid">
          {cards.map(([label, val, target, sub]: any) => (
            <button
              key={label}
              type="button"
              className="stat stat-btn"
              onClick={() => onNavigate(target)}
            >
              <span>{label}</span>
              <strong>{val}</strong>
              <small>{sub}</small>
            </button>
          ))}
        </div>
        <div className="panel">
          <h3>Quick Actions</h3>
          <div className="quick-actions-row">
            <button className="primary" onClick={() => onNavigate('GPU Requests')}>
              <Server size={15} /> Request DGX B200 GPU Access
            </button>
            <button className="secondary" onClick={() => onNavigate('My Projects')}>
              <FolderKanban size={15} /> Submit AI Project
            </button>
            <button className="secondary" onClick={() => onNavigate('Centre Videos & Media')}>
              <Film size={15} /> Watch Centre Videos
            </button>
          </div>
        </div>
      </>
    );
  }

  const cards = [
    ['Registered Users', data.total_users || 0],
    ['Projects', data.total_projects || 0],
    ['Activities', data.total_activities || 0],
    ['GPU Requests', data.total_gpu_requests || 0],
    ...Object.entries(data.roles || {}).map(([k, v]) => [k, v]),
    ['Media & Videos', data.total_media || 0],
  ];
  const pie = Object.entries(data.project_status || {}).map(([name, value]) => ({
    name,
    value,
  }));

  return (
    <>
      <div className="stats-grid">
        {cards.map(([l, v]) => (
          <div key={String(l)} className="stat">
            <span>{String(l)}</span>
            <strong>{v as any}</strong>
            <small>Live database count</small>
          </div>
        ))}
      </div>

      <div className="chart-grid">
        <div className="panel">
          <div className="panel-head">
            <h3>Project Status</h3>
            <span>Current distribution</span>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" outerRadius={88} label>
                {pie.map((_: any, i: number) => (
                  <Cell
                    key={i}
                    fill={['#76B900', '#9ce31d', '#be9337', '#4a7c00', '#627d36', '#d5e6b5'][i % 6]}
                  />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>Department Registrations</h3>
            <span>Users by department</span>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data.departments || []}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#76B900" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="stats-grid compact">
        {Object.entries(data.gpu_status || {}).map(([k, v]) => (
          <div key={k} className="stat">
            <span>GPU · {k}</span>
            <strong>{v as any}</strong>
          </div>
        ))}
      </div>
    </>
  );
}

function uploadToSignedStorage(
  uploadUrl: string,
  file: File,
  mimeType: string,
  onProgress: (progress: number) => void
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', uploadUrl);
    request.setRequestHeader('Content-Type', mimeType);
    request.setRequestHeader('x-upsert', 'false');
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded * 100) / event.total));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        resolve();
      } else {
        reject(new Error(`Supabase Storage upload failed (HTTP ${request.status}).`));
      }
    };
    request.onerror = () => reject(new Error('Could not connect to Supabase Storage during upload.'));
    request.send(file);
  });
}

function AdminMediaStudio({
  media,
  refresh,
}: {
  media: MediaItem[];
  refresh: () => void;
}) {
  const [tab, setTab] = useState<'upload' | 'link'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Centre Video');
  const [externalUrl, setExternalUrl] = useState('');
  const [mediaType, setMediaType] = useState<'video' | 'image'>('video');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const fileIsImage = Boolean(
    file &&
      (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name))
  );
  const featuredMedia = media
    .filter(
      (item) =>
        item.is_published &&
        item.media_type === 'video' &&
        item.category.trim().toLowerCase() === 'centre video'
    )
    .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0))[0];

  async function handleFileUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setErr('');
    setMsg('');
    setProgress(0);
    try {
      const uploadSession = (
        await api.post<{
          storage_mode: 'local' | 'supabase';
          upload_url?: string;
          storage_key?: string;
          mime_type?: string;
        }>('/media/upload/sign', {
          filename: file.name,
          content_type: file.type,
          size: file.size,
        })
      ).data;

      if (uploadSession.storage_mode === 'supabase') {
        if (!uploadSession.upload_url || !uploadSession.storage_key || !uploadSession.mime_type) {
          throw new Error('The storage service returned an incomplete upload session.');
        }
        await uploadToSignedStorage(
          uploadSession.upload_url,
          file,
          uploadSession.mime_type,
          setProgress
        );
        await api.post('/media/upload/complete', {
          title: title || file.name,
          description,
          category,
          storage_key: uploadSession.storage_key,
          size: file.size,
          is_published: true,
        });
      } else {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('title', title || file.name);
        fd.append('description', description);
        fd.append('category', category);
        fd.append('is_published', 'true');
        await api.post('/media/upload', fd, {
          onUploadProgress: (ev) => {
            if (ev.total) setProgress(Math.round((ev.loaded * 100) / ev.total));
          },
        });
      }
      setMsg(
        category === 'Centre Video'
          ? 'Published as the single homepage hero video.'
          : category === 'Gallery Video'
            ? 'Published in the Centre Video Library.'
            : 'Uploaded and published to the public & student showcase.'
      );
      setFile(null);
      setTitle('');
      setDescription('');
      refresh();
    } catch (x: any) {
      setErr(x.response?.data?.detail || x.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleLinkAdd(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api.post('/media/link', {
        title,
        description,
        category,
        media_type: mediaType,
        external_url: externalUrl,
        is_published: true,
      });
      setMsg(
        category === 'Centre Video'
          ? 'Published as the single homepage hero video.'
          : category === 'Gallery Video'
            ? 'Published in the Centre Video Library.'
            : 'Media link added to the showcase.'
      );
      setTitle('');
      setDescription('');
      setExternalUrl('');
      refresh();
    } catch (x: any) {
      setErr(x.response?.data?.detail || 'Could not add media link');
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(m: MediaItem) {
    await api.patch(`/media/${m.id}`, { is_published: !m.is_published });
    refresh();
  }

  async function remove(id: number) {
    if (!confirm('Delete this media item?')) return;
    await api.delete(`/media/${id}`);
    refresh();
  }

  return (
    <div className="media-studio">
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>Upload Videos &amp; Campus Photos</h3>
            <p className="muted">
              Choose Centre Video for the single homepage hero, or Gallery Video for multiple videos
              above the photo gallery. Programme Schedule images appear in the public programme schedule.
            </p>
          </div>
          <div className="mode-tabs inline-tabs">
            <button
              type="button"
              className={`mode-tab ${tab === 'upload' ? 'active' : ''}`}
              onClick={() => setTab('upload')}
            >
              <UploadCloud size={15} /> Upload File
            </button>
            <button
              type="button"
              className={`mode-tab ${tab === 'link' ? 'active' : ''}`}
              onClick={() => setTab('link')}
            >
              <Link2 size={15} /> Add Video / Image URL
            </button>
          </div>
        </div>

        {tab === 'upload' ? (
          <form onSubmit={handleFileUpload} className="form-grid" style={{ marginTop: 16 }}>
            <label className="full">
              Select Video (.mp4, .webm, .mov) or Photo (.jpg, .png, .webp)
              <input
                type="file"
                required
                accept=".mp4,.webm,.mov,.m4v,.jpg,.jpeg,.png,.webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                  if (
                    f &&
                    (f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name)) &&
                    (category === 'Centre Video' || category === 'Gallery Video')
                  ) {
                    setCategory('Campus Lab');
                  }
                  if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ''));
                }}
              />
            </label>
            <label>
              Title
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., DGX B200 Campus Launch Walkthrough"
              />
            </label>
            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="Centre Video">Centre Video (Single Homepage Hero)</option>
                <option value="Gallery Video" disabled={fileIsImage}>
                  Gallery Video (Public Library · Multiple)
                </option>
                <option>Workshop Recording</option>
                <option>DGX B200 Hardware</option>
                <option>Campus Lab</option>
                <option>Student Showcase</option>
                <option>Programme Schedule</option>
              </select>
            </label>
            <label className="full">
              Description (optional)
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary visible to students"
              />
            </label>
            {busy && progress > 0 && (
              <div className="full">
                <div className="dept-bar">
                  <div className="dept-bar-fill" style={{ width: `${progress}%` }} />
                </div>
                <small className="muted">Uploading: {progress}%</small>
              </div>
            )}
            {err && <p className="error full">{err}</p>}
            {msg && <p className="success full">{msg}</p>}
            <div className="full">
              <button className="primary" disabled={!file || busy}>
                <UploadCloud size={15} />{' '}
                {busy
                  ? 'Uploading...'
                  : category === 'Centre Video'
                    ? 'Publish Homepage Hero'
                    : category === 'Gallery Video'
                      ? 'Publish Gallery Video'
                      : 'Upload & Publish'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleLinkAdd} className="form-grid" style={{ marginTop: 16 }}>
            <label>
              Title
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., NVIDIA Keynote / Campus Demo"
              />
            </label>
            <label>
              Media Type
              <select
                value={mediaType}
                onChange={(e) => {
                  const nextType = e.target.value as 'video' | 'image';
                  setMediaType(nextType);
                  if (
                    nextType === 'image' &&
                    (category === 'Centre Video' || category === 'Gallery Video')
                  ) {
                    setCategory('Campus Lab');
                  }
                }}
              >
                <option value="video">Video (YouTube / Google Drive / MP4 URL)</option>
                <option value="image">Image URL</option>
              </select>
            </label>
            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="Centre Video">Centre Video (Single Homepage Hero)</option>
                <option value="Gallery Video" disabled={mediaType !== 'video'}>
                  Gallery Video (Public Library · Multiple)
                </option>
                <option>Workshop Recording</option>
                <option>DGX B200 Hardware</option>
                <option>Campus Lab</option>
                <option>Programme Schedule</option>
              </select>
            </label>
            <label>
              URL
              <input
                required
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://youtu.be/... or https://drive.google.com/file/d/..."
              />
            </label>
            <label className="full">
              Description (optional)
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            {err && <p className="error full">{err}</p>}
            {msg && <p className="success full">{msg}</p>}
            <div className="full">
              <button className="primary" disabled={busy}>
                <Link2 size={15} /> Save Link
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="toolbar">
        <h3>Published &amp; Library Media ({media.length})</h3>
      </div>
      <div className="media-admin-grid">
        {media.map((m) => (
          <div key={m.id} className="panel media-admin-card">
            <div className="media-preview-box">
              <MediaRenderer item={m} />
            </div>
            <div className="card-row" style={{ marginTop: 12 }}>
              <span className="badge">{m.category}</span>
              {m.id === featuredMedia?.id && <span className="badge">Homepage Hero</span>}
              <span className="muted">{m.media_type.toUpperCase()}</span>
            </div>
            <h3 style={{ marginTop: 8 }}>{m.title}</h3>
            {m.description && <p className="muted">{m.description}</p>}
            <div className="row-actions">
              <button className="secondary small" onClick={() => togglePublish(m)}>
                {m.is_published ? 'Published ✓' : 'Hidden (Click to Publish)'}
              </button>
              <button className="secondary small" onClick={() => remove(m.id)}>
                <Trash2 size={13} /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StudentMediaLibrary({ media }: { media: MediaItem[] }) {
  const [filter, setFilter] = useState<'all' | 'video' | 'image'>('all');
  const rows = media.filter((m) => filter === 'all' || m.media_type === filter);
  return (
    <>
      <div className="toolbar">
        <h3>Centre Videos &amp; Lab Gallery</h3>
        <div className="head-actions">
          <button className={`small ${filter === 'all' ? 'primary' : 'secondary'}`} onClick={() => setFilter('all')}>
            All ({media.length})
          </button>
          <button className={`small ${filter === 'video' ? 'primary' : 'secondary'}`} onClick={() => setFilter('video')}>
            Videos ({media.filter((x) => x.media_type === 'video').length})
          </button>
          <button className={`small ${filter === 'image' ? 'primary' : 'secondary'}`} onClick={() => setFilter('image')}>
            Photos ({media.filter((x) => x.media_type === 'image').length})
          </button>
        </div>
      </div>
      <div className="media-admin-grid">
        {rows.map((m) => (
          <div key={m.id} className="panel media-admin-card">
            <div className="media-preview-box">
              <MediaRenderer item={m} />
            </div>
            <div className="card-row" style={{ marginTop: 12 }}>
              <span className="badge">{m.category}</span>
              <span className="muted">{m.media_type.toUpperCase()}</span>
            </div>
            <h3 style={{ marginTop: 8 }}>{m.title}</h3>
            {m.description && <p className="muted">{m.description}</p>}
          </div>
        ))}
      </div>
      {!rows.length && <div className="empty">No media published yet.</div>}
    </>
  );
}

function Projects({
  rows,
  admin,
  refresh,
}: {
  rows: any[];
  admin: boolean;
  refresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({});
  async function submit(e: FormEvent) {
    e.preventDefault();
    await api.post('/projects', f);
    setOpen(false);
    setF({});
    refresh();
  }
  async function review(id: number, status: string) {
    const remarks = prompt('Review remarks (optional)') || '';
    await api.patch(`/projects/${id}/review`, null, { params: { status, remarks } });
    refresh();
  }
  return (
    <>
      <div className="toolbar">
        <h3>Project Submissions</h3>
        <button className="primary" onClick={() => setOpen(!open)}>
          <Plus size={16} /> Add Project
        </button>
      </div>
      {open && (
        <form className="panel form-grid" onSubmit={submit}>
          {[
            ['title', 'Project Title'],
            ['problem_statement', 'Problem Statement'],
            ['description', 'Description'],
            ['domain', 'AI Domain (e.g. Generative AI, CV, Healthcare AI)'],
            ['technologies', 'Technologies (PyTorch, CUDA, TensorRT...)'],
            ['team_members', 'Team Members'],
            ['faculty_guide', 'Faculty Guide'],
            ['github_url', 'GitHub URL'],
            ['expected_completion', 'Expected Completion'],
          ].map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                required={['title', 'problem_statement', 'description', 'domain'].includes(k)}
                value={f[k] || ''}
                onChange={(e) => setF({ ...f, [k]: e.target.value })}
              />
            </label>
          ))}
          <div className="full">
            <button className="primary">Save Submission</button>
          </div>
        </form>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Ref</th>
              <th>Project</th>
              <th>Owner</th>
              <th>Domain</th>
              <th>Status</th>
              <th>Remarks</th>
              {admin && <th>Review</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>PRJ-{p.id}</td>
                <td>
                  <b>{p.title}</b>
                  <small>{p.description}</small>
                </td>
                <td>{p.owner_name || 'You'}</td>
                <td>{p.domain}</td>
                <td>
                  <span className="badge">{p.status}</span>
                </td>
                <td>{p.review_remarks || '—'}</td>
                {admin && (
                  <td>
                    <select
                      onChange={(e) => review(p.id, e.target.value)}
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Update
                      </option>
                      {['Under Review', 'Approved', 'In Progress', 'Completed', 'Rejected'].map(
                        (s) => (
                          <option key={s}>{s}</option>
                        )
                      )}
                    </select>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <div className="empty">No project records yet.</div>}
      </div>
    </>
  );
}

function Activities({
  rows,
  admin,
  refresh,
}: {
  rows: any[];
  admin: boolean;
  refresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({});
  async function submit(e: FormEvent) {
    e.preventDefault();
    await api.post('/activities', f);
    setOpen(false);
    setF({});
    refresh();
  }
  return (
    <>
      <div className="toolbar">
        <h3>Programmes &amp; Workshops</h3>
        {admin && (
          <button className="primary" onClick={() => setOpen(!open)}>
            <Plus size={16} /> Create Activity
          </button>
        )}
      </div>
      {open && (
        <form className="panel form-grid" onSubmit={submit}>
          {[
            ['title', 'Activity Title'],
            ['description', 'Description'],
            ['category', 'Category (Workshop / Hackathon / Seminar)'],
            ['activity_date', 'Date (YYYY-MM-DD)'],
            ['activity_time', 'Time'],
            ['venue', 'Venue'],
            ['organizer', 'Organizer'],
            ['eligibility', 'Eligibility'],
            ['deadline', 'Registration Deadline'],
            ['max_participants', 'Maximum Participants'],
          ].map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                required={k === 'title'}
                value={f[k] || ''}
                onChange={(e) => setF({ ...f, [k]: e.target.value })}
              />
            </label>
          ))}
          <div className="full">
            <button className="primary">Publish Activity</button>
          </div>
        </form>
      )}
      <div className="activity-grid">
        {rows.map((a) => (
          <div key={a.id} className="panel activity">
            <div className="activity-icon">
              <CalendarDays size={18} />
            </div>
            <span className="badge">{a.category || 'Programme'}</span>
            <h3>{a.title}</h3>
            <p>{a.description}</p>
            <div className="muted">
              {a.activity_date || 'Date TBA'} · {a.venue || 'Aditya University CoE'}
            </div>
            <div className="activity-foot">
              <span>{a.registrations || 0} registered</span>
              {!admin && (
                a.is_registered ? (
                  <span className="badge">
                    <CheckCircle2 size={12} /> Registered
                  </span>
                ) : (
                  <button
                    className="primary small"
                    onClick={async () => {
                      try {
                        await api.post(`/activities/${a.id}/register`);
                        refresh();
                      } catch (e: any) {
                        alert(e.response?.data?.detail || 'Could not register');
                      }
                    }}
                  >
                    Register
                  </button>
                )
              )}
            </div>
          </div>
        ))}
      </div>
      {!rows.length && <div className="empty">No workshops or activities published yet.</div>}
    </>
  );
}

function GPU({
  rows,
  admin,
  refresh,
}: {
  rows: any[];
  admin: boolean;
  refresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({ gpu_requirement: '1x NVIDIA B200 GPU' });
  const [history, setHistory] = useState<any[] | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    await api.post('/gpu-requests', f);
    setOpen(false);
    setF({ gpu_requirement: '1x NVIDIA B200 GPU' });
    refresh();
  }
  async function review(id: number, status: string) {
    const remarks = prompt('Administrator remarks') || '';
    await api.patch(`/gpu-requests/${id}/review`, null, { params: { status, remarks } });
    refresh();
  }
  async function showHistory(id: number) {
    const res = await api.get(`/gpu-requests/${id}/history`);
    setHistory(res.data);
  }
  return (
    <>
      <div className="toolbar">
        <h3>DGX B200 GPU Access Requests</h3>
        {!admin && (
          <button className="primary" onClick={() => setOpen(!open)}>
            <Plus size={16} /> New GPU Request
          </button>
        )}
      </div>
      {open && (
        <form className="panel form-grid" onSubmit={submit}>
          <label>
            Project Name
            <input
              required
              value={f.project_name || ''}
              onChange={(e) => setF({ ...f, project_name: e.target.value })}
            />
          </label>
          <label>
            GPU Requirement
            <select
              value={f.gpu_requirement || '1x NVIDIA B200 GPU'}
              onChange={(e) => setF({ ...f, gpu_requirement: e.target.value })}
            >
              <option>1x NVIDIA B200 GPU (180 GB)</option>
              <option>2x NVIDIA B200 GPUs (360 GB)</option>
              <option>4x NVIDIA B200 GPUs (720 GB)</option>
              <option>8x NVIDIA B200 Full Node (1.44 TB)</option>
            </select>
          </label>
          <label>
            Research Purpose
            <input
              required
              value={f.purpose || ''}
              onChange={(e) => setF({ ...f, purpose: e.target.value })}
            />
          </label>
          <label>
            Workload Description
            <input
              required
              value={f.workload || ''}
              onChange={(e) => setF({ ...f, workload: e.target.value })}
              placeholder="PyTorch LLM fine-tuning / Vision training"
            />
          </label>
          <label>
            Required Duration
            <input
              value={f.duration || ''}
              onChange={(e) => setF({ ...f, duration: e.target.value })}
              placeholder="e.g., 2 Weeks / 40 GPU Hours"
            />
          </label>
          <label>
            Faculty Guide
            <input
              value={f.faculty_guide || ''}
              onChange={(e) => setF({ ...f, faculty_guide: e.target.value })}
            />
          </label>
          <label className="full">
            Additional Remarks
            <input
              value={f.remarks || ''}
              onChange={(e) => setF({ ...f, remarks: e.target.value })}
            />
          </label>
          <div className="full">
            <button className="primary">Submit GPU Request</button>
          </div>
        </form>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Ref ID</th>
              <th>Project</th>
              <th>GPU Requirement</th>
              <th>Duration</th>
              <th>Status</th>
              <th>Admin Remarks</th>
              <th>History</th>
              {admin && <th>Decision</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id}>
                <td>GPU-{g.id}</td>
                <td>
                  <b>{g.project_name}</b>
                  <small>{g.purpose}</small>
                </td>
                <td>{g.gpu_requirement}</td>
                <td>{g.duration || '—'}</td>
                <td>
                  <span className="badge">{g.status}</span>
                </td>
                <td>{g.admin_remarks || '—'}</td>
                <td>
                  <button className="secondary small" onClick={() => showHistory(g.id)}>
                    Timeline
                  </button>
                </td>
                {admin && (
                  <td>
                    <select
                      defaultValue=""
                      onChange={(e) => review(g.id, e.target.value)}
                    >
                      <option value="" disabled>
                        Update
                      </option>
                      {['Under Review', 'Approved', 'Rejected', 'Completed'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <div className="empty">No GPU requests found.</div>}
      </div>
      {history && (
        <div className="panel" style={{ marginTop: 14 }}>
          <div className="panel-head">
            <h3>Request Audit Timeline</h3>
            <button className="secondary small" onClick={() => setHistory(null)}>
              Close
            </button>
          </div>
          {history.map((h, i) => (
            <p key={i} className="muted" style={{ marginTop: 8 }}>
              <b>{h.status}</b> — {h.remarks || 'Updated'} ({h.created_at?.slice(0, 16).replace('T', ' ')})
            </p>
          ))}
        </div>
      )}
      <p className="muted note">
        DGX B200 hardware telemetry is not live-connected; this portal manages institutional access requests and approvals.
      </p>
    </>
  );
}

function Announcements({
  rows,
  admin,
  refresh,
}: {
  rows: any[];
  admin: boolean;
  refresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<any>({ target_role: 'All', is_published: true });
  const [deletingId, setDeletingId] = useState<number | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    await api.post('/announcements', f);
    setOpen(false);
    setF({ target_role: 'All', is_published: true });
    refresh();
  }
  async function remove(a: any) {
    if (
      !window.confirm(
        `Permanently delete "${a.title}" from the public showcase and portal announcements? Existing notifications will remain.`
      )
    ) {
      return;
    }
    setDeletingId(a.id);
    try {
      await api.delete(`/announcements/${a.id}`);
      refresh();
    } catch (error: any) {
      window.alert(error.response?.data?.detail || 'Could not delete announcement.');
    } finally {
      setDeletingId(null);
    }
  }
  return (
    <>
      <div className="toolbar">
        <h3>Centre Announcements</h3>
        {admin && (
          <button className="primary" onClick={() => setOpen(!open)}>
            <Plus size={16} /> New Announcement
          </button>
        )}
      </div>
      {open && (
        <form className="panel form-grid" onSubmit={submit}>
          <label>
            Title
            <input
              required
              value={f.title || ''}
              onChange={(e) => setF({ ...f, title: e.target.value })}
            />
          </label>
          <label>
            Target Role
            <select
              value={f.target_role}
              onChange={(e) => setF({ ...f, target_role: e.target.value })}
            >
              {['All', ...RESEARCH_ROLES].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="full">
            Message
            <textarea
              required
              value={f.body || ''}
              onChange={(e) => setF({ ...f, body: e.target.value })}
            />
          </label>
          <div className="full">
            <button className="primary">Publish</button>
          </div>
        </form>
      )}
      {rows.map((a) => (
        <div key={a.id} className="panel announcement">
          <div className="eyebrow">
            {a.target_role} · {a.created_at?.slice(0, 10) || 'Recently published'}
          </div>
          <h3>{a.title}</h3>
          <p>{a.body}</p>
          {admin && (
            <div className="row-actions">
              <button
                className="danger small"
                disabled={deletingId !== null}
                onClick={() => remove(a)}
              >
                <Trash2 size={13} /> {deletingId === a.id ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          )}
        </div>
      ))}
      {!rows.length && <div className="empty">No announcements available.</div>}
    </>
  );
}

function UsersPanel({
  rows,
  search,
  setSearch,
  refresh,
}: {
  rows: any[];
  search: string;
  setSearch: (s: string) => void;
  refresh: () => void;
}) {
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [adminDraft, setAdminDraft] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  });
  const [adminFormError, setAdminFormError] = useState('');
  const [adminFormMessage, setAdminFormMessage] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  function resetAdminDraft() {
    setAdminDraft({
      full_name: '',
      email: '',
      phone: '',
      password: '',
      confirm_password: '',
    });
  }

  async function createAdmin(e: FormEvent) {
    e.preventDefault();
    setAdminFormError('');
    setAdminFormMessage('');
    if (adminDraft.password !== adminDraft.confirm_password) {
      setAdminFormError('Passwords do not match.');
      return;
    }

    setCreatingAdmin(true);
    try {
      await api.post('/users/admin', {
        full_name: adminDraft.full_name,
        email: adminDraft.email,
        phone: adminDraft.phone,
        password: adminDraft.password,
      });
      resetAdminDraft();
      setShowAdminForm(false);
      setAdminFormMessage(
        'Administrator account created. Share the initial password securely and ask them to change it after signing in.'
      );
      refresh();
    } catch (error: any) {
      setAdminFormError(
        error.response?.data?.detail || 'Could not create administrator account.'
      );
    } finally {
      setCreatingAdmin(false);
    }
  }

  return (
    <>
      <div className="toolbar">
        <h3>Registered Users</h3>
        <div className="users-toolbar-actions">
          <div className="search">
            <Search size={16} />
            <input
              placeholder="Search name, email or roll number"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            className="primary"
            type="button"
            onClick={() => {
              const next = !showAdminForm;
              setShowAdminForm(next);
              if (!next) resetAdminDraft();
              setAdminFormError('');
              setAdminFormMessage('');
            }}
          >
            <Plus size={16} /> Add Administrator
          </button>
        </div>
      </div>
      {adminFormMessage && <p className="success">{adminFormMessage}</p>}
      {showAdminForm && (
        <form className="panel form-grid" onSubmit={createAdmin}>
          <label>
            Full name
            <input
              required
              minLength={2}
              maxLength={140}
              value={adminDraft.full_name}
              onChange={(e) =>
                setAdminDraft({ ...adminDraft, full_name: e.target.value })
              }
            />
          </label>
          <label>
            Email
            <input
              type="email"
              required
              value={adminDraft.email}
              onChange={(e) =>
                setAdminDraft({ ...adminDraft, email: e.target.value })
              }
            />
          </label>
          <label>
            Phone
            <input
              type="tel"
              required
              minLength={10}
              maxLength={20}
              value={adminDraft.phone}
              onChange={(e) =>
                setAdminDraft({ ...adminDraft, phone: e.target.value })
              }
            />
          </label>
          <label>
            Initial password
            <input
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={adminDraft.password}
              onChange={(e) =>
                setAdminDraft({ ...adminDraft, password: e.target.value })
              }
            />
          </label>
          <label>
            Confirm password
            <input
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={adminDraft.confirm_password}
              onChange={(e) =>
                setAdminDraft({ ...adminDraft, confirm_password: e.target.value })
              }
            />
          </label>
          <p className="muted note full">
            Passwords need uppercase, lowercase, a number, and a symbol. Use a
            strong initial password and share it privately; ask the new admin
            to change it after signing in.
          </p>
          {adminFormError && <p className="error full">{adminFormError}</p>}
          <div className="full row-actions">
            <button
              className="secondary"
              type="button"
              disabled={creatingAdmin}
              onClick={() => {
                setShowAdminForm(false);
                resetAdminDraft();
                setAdminFormError('');
              }}
            >
              Cancel
            </button>
            <button className="primary" type="submit" disabled={creatingAdmin}>
              {creatingAdmin ? 'Creating…' : 'Create Administrator'}
            </button>
          </div>
        </form>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Institutional ID</th>
              <th>Email</th>
              <th>Department</th>
              <th>Role</th>
              <th>Account</th>
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((u) =>
                JSON.stringify(u).toLowerCase().includes(search.toLowerCase())
              )
              .map((u) => (
                <tr key={u.id}>
                  <td>
                    <b>{u.full_name}</b>
                  </td>
                  <td>{u.institutional_id}</td>
                  <td>{u.email}</td>
                  <td>{u.department}</td>
                  <td>{u.role}</td>
                  <td>
                    {u.role === 'Admin' ? (
                      <span className="muted">Protected</span>
                    ) : (
                      <button
                        className="secondary small"
                        onClick={async () => {
                          const confirmed = window.confirm(
                            `Permanently delete ${u.full_name} and their account, applications, projects, requests, registrations, and notifications? Published media will be kept. This cannot be undone.`
                          );
                          if (!confirmed) return;
                          try {
                            await api.delete(`/users/${u.id}`);
                            refresh();
                          } catch (error: any) {
                            window.alert(
                              error.response?.data?.detail || 'Could not delete user.'
                            );
                          }
                        }}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Notifications({ rows, refresh }: { rows: any[]; refresh: () => void }) {
  return (
    <div className="stack">
      {rows.map((n) => (
        <div key={n.id} className="panel">
          <div className="card-row">
            <div className="eyebrow">{n.created_at?.slice(0, 10)}</div>
            {!n.is_read && (
              <button
                className="secondary small"
                onClick={async () => {
                  await api.patch(`/notifications/${n.id}/read`);
                  refresh();
                }}
              >
                Mark read
              </button>
            )}
          </div>
          <h3>{n.title}</h3>
          <p className="muted">{n.message}</p>
        </div>
      ))}
      {!rows.length && <div className="empty">No notifications yet.</div>}
    </div>
  );
}

function ProfilePanel({
  user,
  setUser,
}: {
  user: AuthUser;
  setUser: (u: AuthUser) => void;
}) {
  const [f, setF] = useState({
    full_name: user.full_name,
    phone: user.phone,
    department: user.department,
    area_of_interest: user.area_of_interest || '',
    technical_skills: user.technical_skills || '',
  });
  const [saved, setSaved] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwSaved, setPwSaved] = useState('');
  const [pwErr, setPwErr] = useState('');

  const pwCheck = newPassword ? validatePasswordPolicy(newPassword) : { ok: true, reason: '' };

  async function submitProfile(e: FormEvent) {
    e.preventDefault();
    setSaved('');
    setProfileErr('');
    try {
      const updated = await updateAccountProfile(user, f);
      setUser(updated);
      setSaved('Profile updated');
    } catch (err: any) {
      setProfileErr(err?.response?.data?.detail || err?.message || 'Could not update profile');
    }
  }

  async function submitPasswordChange(e: FormEvent) {
    e.preventDefault();
    setPwSaved('');
    setPwErr('');
    if (!pwCheck.ok) {
      setPwErr(pwCheck.reason);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr('New password and confirmation do not match.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await changeAccountPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSaved(res?.message || 'Password updated successfully.');
    } catch (err: any) {
      setPwErr(err?.response?.data?.detail || err?.message || 'Could not change password');
    } finally {
      setPwBusy(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 20, maxWidth: 760 }}>
      <form className="panel form-grid" onSubmit={submitProfile}>
        <div className="full" style={{ marginBottom: 4 }}>
          <h3 style={{ margin: 0 }}>Account Profile</h3>
          <small className="muted">
            Signed in as <code>{user.email}</code> · Role: <strong>{user.role}</strong>
            {user.role === 'Admin' ? ' (Fixed Administrator)' : ''}
          </small>
        </div>
        <label>
          Full Name
          <input
            value={f.full_name}
            onChange={(e) => setF({ ...f, full_name: e.target.value })}
          />
        </label>
        <label>
          Phone
          <input
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
          />
        </label>
        <label className="full">
          Department
          <input
            value={f.department}
            onChange={(e) => setF({ ...f, department: e.target.value })}
          />
        </label>
        <label className="full">
          Area of Interest
          <input
            value={f.area_of_interest}
            onChange={(e) => setF({ ...f, area_of_interest: e.target.value })}
          />
        </label>
        <label className="full">
          Technical Skills
          <input
            value={f.technical_skills}
            onChange={(e) => setF({ ...f, technical_skills: e.target.value })}
          />
        </label>
        {saved && <p className="success full">{saved}</p>}
        {profileErr && <p className="error-msg full">{profileErr}</p>}
        <div className="full">
          <button className="primary">Save Profile</button>
        </div>
      </form>

      <form className="panel form-grid" onSubmit={submitPasswordChange}>
        <div className="full" style={{ marginBottom: 4 }}>
          <h3 style={{ margin: 0 }}>Change Password</h3>
          <small className="muted">
            Use at least 8 characters with uppercase, lowercase, number, and symbol (works across both AWS Cognito and local login).
          </small>
        </div>
        <label className="full">
          Current Password
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Enter current password"
          />
        </label>
        <label>
          New Password
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password"
          />
          {newPassword && !pwCheck.ok && <small className="error-msg">{pwCheck.reason}</small>}
        </label>
        <label>
          Confirm New Password
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
          />
        </label>
        {pwSaved && <p className="success full">{pwSaved}</p>}
        {pwErr && <p className="error-msg full">{pwErr}</p>}
        <div className="full">
          <button className="primary" disabled={pwBusy || !pwCheck.ok}>
            {pwBusy ? 'Updating Password...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}

function Reports() {
  return (
    <div className="report-grid">
      {['users', 'projects', 'activities', 'gpu-requests'].map((k) => (
        <div key={k} className="panel">
          <h3>{k.replace('-', ' ').toUpperCase()}</h3>
          <p className="muted">Export current database records.</p>
          <div className="row-actions">
            <button className="primary small" onClick={() => download(k, 'xlsx')}>
              Excel
            </button>
            <button className="secondary small" onClick={() => download(k, 'pdf')}>
              PDF
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

async function download(k: string, f: string) {
  const r = await api.get(`/reports/${k}?format=${f}`, { responseType: 'blob' });
  const u = URL.createObjectURL(r.data);
  const a = document.createElement('a');
  a.href = u;
  a.download = `${k}.${f}`;
  a.click();
  URL.revokeObjectURL(u);
}

function AdminApplicationsPanel({
  rows,
  refresh,
}: {
  rows: ProgrammeApplication[];
  refresh: () => void;
}) {
  const [filterStatus, setFilterStatus] = useState('');
  const [q, setQ] = useState('');
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [selected, setSelected] = useState<ProgrammeApplication | null>(null);

  const filtered = rows.filter((a) => {
    if (filterStatus && a.status !== filterStatus) return false;
    if (q.trim()) {
      const hay = `${a.application_id} ${a.full_name} ${a.email} ${a.institutional_id} ${a.department} ${a.role}`.toLowerCase();
      if (!hay.includes(q.trim().toLowerCase())) return false;
    }
    return true;
  });

  async function updateStatus(appId: string, status: string) {
    setBusyId(appId);
    setFeedback('');
    setError('');
    try {
      const remarks = remarksMap[appId] ?? '';
      const updated = await reviewApplicationAdmin(appId, status, remarks);
      const emailMsg = updated.email_delivery?.sent
        ? `Confirmation email sent (${updated.email_delivery.provider}).`
        : 'Status updated in database.';
      setFeedback(`${appId} updated to "${status}". ${emailMsg}`);
      if (selected?.application_id === appId) {
        setSelected(updated);
      }
      refresh();
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        err?.message ||
        'Failed to update application status';
      setError(detail);
      if (err?.response?.status === 404) {
        refresh();
      }
    } finally {
      setBusyId('');
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>Programme Entry Applications ({rows.length})</h3>
            <p className="muted">
              Approved applications remain visible here for proof and records. Use <b>All Statuses</b> to see pending, approved, and rejected applications.
            </p>
          </div>
          <div className="head-actions">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{ width: 180 }}
            >
              <option value="">All Statuses</option>
              <option value="Received by Admin">Received by Admin</option>
              <option value="Under Review">Under Review</option>
              <option value="On Process">On Process</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
            <div className="search" style={{ width: 250 }}>
              <Search size={16} />
              <input
                placeholder="Search APP-ID, email, roll no..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
        </div>
        {feedback && <p className="success-msg" style={{ marginTop: 10 }}>{feedback}</p>}
        {error && <p className="error-msg" style={{ marginTop: 10 }}>{error}</p>}
      </div>

      <div className="application-status-summary">
        {['Received by Admin', 'Under Review', 'On Process', 'Approved', 'Rejected'].map((status) => (
          <button
            type="button"
            key={status}
            className={filterStatus === status ? 'status-summary-item active' : 'status-summary-item'}
            onClick={() => setFilterStatus(status)}
          >
            <span>{status}</span>
            <strong>{rows.filter((app) => app.status === status).length}</strong>
          </button>
        ))}
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Application ID</th>
              <th>Applicant</th>
              <th>Outlook (.in) Email</th>
              <th>Role / Dept</th>
              <th>Programme Track</th>
              <th>Status</th>
              <th>Remarks</th>
              <th>Manual Decision</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.application_id}>
                <td>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setSelected(a)}
                  >
                    {a.application_id}
                  </button>
                </td>
                <td>
                  <b>{a.full_name}</b>
                  <small>{a.institutional_id}</small>
                </td>
                <td>{a.email}</td>
                <td>
                  {a.role}
                  <small>{a.department}</small>
                </td>
                <td>{a.programme_track || 'NVIDIA CoE Programme'}</td>
                <td>
                  <span className="badge">{a.status}</span>
                </td>
                <td>
                  <input
                    placeholder="Admin remarks..."
                    value={remarksMap[a.application_id] ?? a.admin_remarks ?? ''}
                    onChange={(e) =>
                      setRemarksMap({ ...remarksMap, [a.application_id]: e.target.value })
                    }
                    style={{ minWidth: 160 }}
                  />
                </td>
                <td>
                  <div className="row-actions" style={{ marginTop: 0 }}>
                    <button
                      type="button"
                      className="secondary small"
                      disabled={busyId === a.application_id || ['Approved', 'Rejected'].includes(a.status)}
                      onClick={() => updateStatus(a.application_id, 'On Process')}
                    >
                      On Process
                    </button>
                    <button
                      type="button"
                      className="primary small"
                      disabled={busyId === a.application_id || ['Approved', 'Rejected'].includes(a.status)}
                      onClick={() => updateStatus(a.application_id, 'Approved')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="secondary small"
                      disabled={busyId === a.application_id || ['Approved', 'Rejected'].includes(a.status)}
                      onClick={() => updateStatus(a.application_id, 'Rejected')}
                    >
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <div className="empty">
            {filterStatus
              ? `No applications are currently ${filterStatus}.`
              : 'No programme applications have been submitted and verified yet.'}
          </div>
        )}
      </div>

      {selected && (
        <div className="panel">
          <div className="panel-head" style={{ marginBottom: 12 }}>
            <h3>Selected Application Timeline · {selected.application_id}</h3>
            <button type="button" className="secondary small" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>
          <ApplicationTracker app={selected} />
        </div>
      )}
    </div>
  );
}

