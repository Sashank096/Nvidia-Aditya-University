import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  ExternalLink,
  Film,
  FileText,
  Layers,
  Moon,
  Play,
  Search,
  Sparkles,
  Sun,
  Users,
  X,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import { PartnerLockup } from '../components/BrandLogos';
import { getEmbedUrl, MediaItem, MediaRenderer, resolveMediaUrl } from '../components/MediaPlayer';
import ApplicationTracker from '../components/ApplicationTracker';
import { trackApplication } from '../services/coeService';
import { fetchPublicShowcase } from '../services/portalDataService';
import {
  COMPLETED_WORKSHOPS,
  DGX_B200_SPECS,
  GPU_ALLOCATION,
  HERO_METRICS,
  MARQUEE_ITEMS,
  REFERENCE_DOCS,
  RESEARCH_DOMAINS,
  ROADMAP_2027,
  SAMPLE_PROJECTS,
} from '../data/showcaseDefaults';
import type { AuthUser, ProgrammeApplication } from '../types/coe';

type ShowcasePayload = {
  stats: {
    total_users: number;
    total_students: number;
    total_faculty: number;
    total_projects: number;
    total_activities: number;
    total_videos: number;
    total_media: number;
  };
  departments: { name: string; count: number }[];
  activities: any[];
  announcements: any[];
  projects: any[];
  media: MediaItem[];
};

const FALLBACK_GALLERY: MediaItem[] = [
  { id: 101, title: 'NVIDIA DGX B200 — Exploded 8x Blackwell Architecture', category: 'DGX B200 Hardware', url: '/media/dgx-exploded.jpg', media_type: 'image', source_kind: 'external', description: 'Eight NVIDIA Blackwell B200 GPUs engineered for campus AI training and inference.', is_published: true },
  { id: 102, title: 'NVIDIA DGX B200 — System Chassis', category: 'DGX B200 Hardware', url: '/media/dgx-angled.jpg', media_type: 'image', source_kind: 'external', description: '10U rack-mount Blackwell supercomputer delivering 1,440 GB HBM3e memory.', is_published: true },
  { id: 103, title: 'DGX B200 Front View — Fan & NVMe Bays', category: 'DGX B200 Hardware', url: '/media/dgx-bays.jpg', media_type: 'image', source_kind: 'external', description: 'Front view with bezel removed showing thermal fan modules and 8x 3.84 TB NVMe bays.', is_published: true },
  { id: 104, title: 'DGX B200 Rear I/O — ConnectX-7 & PSUs', category: 'DGX B200 Hardware', url: '/media/dgx-rear.jpg', media_type: 'image', source_kind: 'external', description: 'Six 3.3 kW redundant PSUs, 8x ConnectX-7 OSFP ports, and BMC management.', is_published: true },
  { id: 105, title: 'NVIDIA DGX Chassis — Gold Bezel View', category: 'DGX B200 Hardware', url: '/media/dgx-gold.jpg', media_type: 'image', source_kind: 'external', description: 'Signature NVIDIA DGX chassis at Aditya University.', is_published: true },
  { id: 106, title: 'AI & Deep Learning Lab Session — Aditya University', category: 'Campus Lab', url: '/media/lab-lecture.png', media_type: 'image', source_kind: 'external', description: 'Hands-on NVIDIA Deep Learning & GPU computing workshop.', is_published: true },
  { id: 107, title: 'Faculty & Research Team Collaboration', category: 'Campus Lab', url: '/media/lab-team.png', media_type: 'image', source_kind: 'external', description: 'Faculty mentors collaborating on accelerated AI projects.', is_published: true },
];

const SUPPLIED_WORKSHOP_GALLERY: MediaItem[] = [
  { id: 109, title: 'NVIDIA DLI Fundamentals of Deep Learning — Lab Session', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-01.jpeg', media_type: 'image', source_kind: 'external', description: 'Participants work through hands-on deep learning activities with an instructor.', is_published: true },
  { id: 110, title: 'NVIDIA DLI Workshop — Instructor Demonstration', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-02.jpeg', media_type: 'image', source_kind: 'external', description: 'Instructor-led demonstration during the Fundamentals of Deep Learning programme.', is_published: true },
  { id: 111, title: 'NVIDIA DLI Workshop — Guest Session', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-03.jpeg', media_type: 'image', source_kind: 'external', description: 'A guest speaker shares insights with the workshop cohort.', is_published: true },
  { id: 112, title: 'Deep Learning Workshop — Practical Walkthrough', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-04.jpeg', media_type: 'image', source_kind: 'external', description: 'A practical walkthrough of deep learning concepts and tools.', is_published: true },
  { id: 113, title: 'NVIDIA DLI Training — Participant Cohort', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-05.jpeg', media_type: 'image', source_kind: 'external', description: 'Students and faculty gather after the NVIDIA DLI training programme.', is_published: true },
  { id: 114, title: 'NVIDIA DLI Workshop — Recognition Session', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-06.jpeg', media_type: 'image', source_kind: 'external', description: 'Faculty and resource persons mark the completion of the training session.', is_published: true },
  { id: 115, title: 'Deep Learning Workshop — Faculty Talk', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-07.jpeg', media_type: 'image', source_kind: 'external', description: 'A faculty speaker presents during the NVIDIA DLI workshop.', is_published: true },
  { id: 116, title: 'NVIDIA DLI Workshop — Interactive Session', category: 'NVIDIA DLI Workshop', url: '/media/nvidia-dli-workshop-08.jpeg', media_type: 'image', source_kind: 'external', description: 'An interactive instructor session with students and faculty.', is_published: true },
];

const FALLBACK_CENTRE_VIDEO: MediaItem = {
  id: 108,
  title: 'NVIDIA DGX B200 — The Foundation for Your AI Centre of Excellence',
  category: 'Centre Video',
  url: 'https://www.youtube.com/watch?v=y3RMZnkRl2A',
  external_url: 'https://www.youtube.com/watch?v=y3RMZnkRl2A',
  media_type: 'video',
  source_kind: 'external',
  description: 'Official overview of the 8-GPU NVIDIA Blackwell DGX B200 architecture.',
  is_published: true,
};

function FeaturedVideoPreview({ item, autoPlay = false }: { item: MediaItem; autoPlay?: boolean }) {
  const [playing, setPlaying] = useState(autoPlay);
  const embedUrl = getEmbedUrl(item.external_url || item.url);
  const videoId = embedUrl?.match(/youtube\.com\/embed\/([^/?]+)/)?.[1];
  const privacyEmbedUrl = videoId
    ? `https://www.youtube-nocookie.com/embed/${videoId}`
    : embedUrl;

  if (!embedUrl) return <MediaRenderer item={item} autoPlay />;

  return (
    <div className="featured-video-preview">
      {playing ? (
        <iframe
          src={`${privacyEmbedUrl}?autoplay=1&mute=1&playsinline=1&rel=0&vq=small&iv_load_policy=3&enablejsapi=1`}
          title={item.title}
          loading="eager"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="featured-video-poster"
          aria-label={`Play ${item.title}`}
          onClick={() => setPlaying(true)}
        >
          {videoId && (
            <img
              src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`}
              alt={item.title}
              loading="eager"
            />
          )}
          <span className="featured-video-tag">NVIDIA DGX B200 · FEATURED VIDEO</span>
          <span className="featured-video-play">
            <Play size={19} fill="currentColor" />
            Play video
          </span>
        </button>
      )}
    </div>
  );
}

function AnimatedMetricValue({ value, className }: { value: string; className?: string }) {
  const valueRef = useRef<HTMLElement>(null);
  const [displayValue, setDisplayValue] = useState(() => {
    return value.replace(/\d[\d,]*(?:\.\d+)?/g, (number) => {
      const decimals = number.split('.')[1]?.length || 0;
      return decimals
        ? `0.${'0'.repeat(decimals)}`
        : /^0\d/.test(number)
          ? '0'.repeat(number.length)
          : '0';
    });
  });

  useEffect(() => {
    const node = valueRef.current;
    const numbers = value.match(/\d[\d,]*(?:\.\d+)?/g) || [];
    if (!numbers.length || !node) {
      setDisplayValue(value);
      return;
    }

    const format = (progress: number) => {
      return value.replace(/\d[\d,]*(?:\.\d+)?/g, (rawNumber) => {
        const target = Number(rawNumber.replace(/,/g, ''));
        const decimals = rawNumber.split('.')[1]?.length || 0;
        const preserveLeadingZero = decimals === 0 && /^0\d/.test(rawNumber);
        const rounded = (target * progress).toFixed(decimals);
        const formatted = rawNumber.includes(',')
          ? Number(rounded).toLocaleString('en-US', {
              minimumFractionDigits: decimals,
              maximumFractionDigits: decimals,
            })
          : rounded;
        return preserveLeadingZero ? formatted.padStart(rawNumber.length, '0') : formatted;
      });
    };
    setDisplayValue(format(0));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      setDisplayValue(value);
      return;
    }

    let frame = 0;
    let startTime = 0;
    const duration = 1100;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const animate = (time: number) => {
          if (!startTime) startTime = time;
          const progress = Math.min((time - startTime) / duration, 1);
          const eased = 1 - (1 - progress) ** 3;
          setDisplayValue(format(eased));
          if (progress < 1) frame = requestAnimationFrame(animate);
        };
        frame = requestAnimationFrame(animate);
      },
      { threshold: 0.45 }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return <strong ref={valueRef} className={className} aria-label={value}>{displayValue}</strong>;
}

export default function LandingPage({
  user,
  dark,
  setDark,
  onLogout,
}: {
  user: AuthUser | null;
  dark: boolean;
  setDark: (v: boolean) => void;
  onLogout: () => void;
}) {
  const [showcase, setShowcase] = useState<ShowcasePayload | null>(null);
  const [showcaseError, setShowcaseError] = useState(false);
  const photoRailRef = useRef<HTMLDivElement>(null);
  const photoRailPauseUntilRef = useRef(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [projectSearch, setProjectSearch] = useState('');
  const [activeMedia, setActiveMedia] = useState<MediaItem | null>(null);
  const [activeView, setActiveView] = useState<'exploded' | 'rear' | 'bays' | 'gold'>('exploded');
  const [refInput, setRefInput] = useState('');
  const [refResult, setRefResult] = useState<ProgrammeApplication | null>(null);
  const [refError, setRefError] = useState('');
  const [accessTab, setAccessTab] = useState<'student' | 'faculty'>('student');
  const nav = useNavigate();

  useEffect(() => {
    let mounted = true;
    const loadShowcase = () => {
      fetchPublicShowcase()
        .then((data) => {
          if (!mounted) return;
          setShowcase(data);
          setShowcaseError(false);
        })
        .catch((error) => {
          if (!mounted) return;
          console.error('Unable to load public portal metrics and media.', error);
          setShowcaseError(true);
        });
    };

    loadShowcase();
    const refreshInterval = window.setInterval(loadShowcase, 60_000);
    return () => {
      mounted = false;
      window.clearInterval(refreshInterval);
    };
  }, []);

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotionPreference = () => setPrefersReducedMotion(motionPreference.matches);
    motionPreference.addEventListener('change', updateMotionPreference);
    return () => motionPreference.removeEventListener('change', updateMotionPreference);
  }, []);

  const videos = useMemo(
    () =>
      (showcase?.media || [])
        .filter((m) => m.media_type === 'video')
        .sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0)),
    [showcase]
  );
  const featuredVideo =
    videos.find((video) => video.category?.trim().toLowerCase() === 'centre video') ||
    videos[0] ||
    FALLBACK_CENTRE_VIDEO;

  const photos = useMemo(() => {
    const live = (showcase?.media || []).filter((m) => m.media_type === 'image');
    return [
      ...SUPPLIED_WORKSHOP_GALLERY,
      ...(live.length > 0 ? live : FALLBACK_GALLERY),
    ];
  }, [showcase]);

  useEffect(() => {
    const rail = photoRailRef.current;
    if (!rail || prefersReducedMotion) return;
    const firstGroup = rail.querySelector<HTMLElement>('.photo-rail-group');
    if (!firstGroup) return;

    let frameId = 0;
    let previousTime = 0;
    const pauseForInteraction = () => {
      photoRailPauseUntilRef.current = performance.now() + 2500;
    };
    const movePhotos = (time: number) => {
      const elapsed = previousTime ? Math.min(time - previousTime, 64) : 0;
      previousTime = time;

      const loopWidth = firstGroup.offsetWidth;
      const paused =
        document.hidden ||
        rail.matches(':hover') ||
        rail.contains(document.activeElement) ||
        performance.now() < photoRailPauseUntilRef.current;

      if (!paused && loopWidth > 0) {
        rail.scrollLeft += elapsed * 0.07;
      }
      if (loopWidth > 0 && rail.scrollLeft >= loopWidth) {
        rail.scrollLeft %= loopWidth;
      }
      frameId = window.requestAnimationFrame(movePhotos);
    };

    rail.addEventListener('pointerdown', pauseForInteraction, { passive: true });
    rail.addEventListener('wheel', pauseForInteraction, { passive: true });
    frameId = window.requestAnimationFrame(movePhotos);
    return () => {
      window.cancelAnimationFrame(frameId);
      rail.removeEventListener('pointerdown', pauseForInteraction);
      rail.removeEventListener('wheel', pauseForInteraction);
    };
  }, [prefersReducedMotion, photos.length]);

  const combinedProjects = useMemo(() => {
    const live = (showcase?.projects || []).map((p) => ({ ...p, live: true }));
    return [...live, ...SAMPLE_PROJECTS];
  }, [showcase]);

  const filteredProjects = useMemo(() => {
    return combinedProjects.filter((p) => {
      const matchDomain =
        selectedDomain === 'All' ||
        (p.domain || '').toLowerCase().includes(selectedDomain.toLowerCase());
      const q = projectSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        `${p.title} ${p.domain} ${p.technologies || ''} ${p.owner_name || ''}`
          .toLowerCase()
          .includes(q);
      return matchDomain && matchSearch;
    });
  }, [combinedProjects, selectedDomain, projectSearch]);

  const hardwareViews = {
    exploded: { src: '/media/dgx-exploded.jpg', label: '8x NVIDIA Blackwell B200 Exploded Architecture' },
    rear: { src: '/media/dgx-rear.jpg', label: 'Rear I/O · 6x 3.3 kW PSUs & 8x ConnectX-7 Ports' },
    bays: { src: '/media/dgx-bays.jpg', label: 'Front Service View · Fan Modules & 8x NVMe Bays' },
    gold: { src: '/media/dgx-gold.jpg', label: 'Front Bezel · 10U Rack-Mount AI Supercomputer' },
  };

  async function checkStatus(e: FormEvent) {
    e.preventDefault();
    setRefError('');
    setRefResult(null);
    if (!refInput.trim()) return;
    try {
      const data = await trackApplication(refInput.trim());
      setRefResult(data);
    } catch (err: any) {
      setRefError(err?.response?.data?.detail || err?.message || 'Application reference not found');
    }
  }

  function scrollPhotoRail(direction: -1 | 1) {
    const rail = photoRailRef.current;
    if (!rail) return;
    photoRailPauseUntilRef.current = performance.now() + 2500;
    rail.scrollBy({
      left: direction * rail.clientWidth * 0.82,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }

  return (
    <div className="landing-root">
      {/* Top Marquee Strip */}
      <div className="marquee-strip" aria-label="NVIDIA CoE Highlights">
        <div className="marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={idx} className="marquee-item">
              <span className="marquee-dot" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Sticky Glass Header */}
      <header className="pub-nav">
        <a href="#top" className="pub-brand" aria-label="NVIDIA x Aditya University Home">
          <PartnerLockup />
        </a>

        <nav className="pub-links" aria-label="Sections">
          <a href="#centre">CENTRE</a>
          <a href="#infrastructure">DGX B200</a>
          <a href="#research">RESEARCH</a>
          <a href="#workshops">WORKSHOPS</a>
          <a href="#gallery">VIDEOS & GALLERY</a>
          <a href="#access">ACCESS</a>
        </nav>

        <div className="pub-actions">
          <button
            className="icon-btn"
            title={dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {user ? (
            <>
              <Link to="/portal" className="pill-btn light">
                {user.role === 'Admin' ? 'Admin Console' : 'Student Portal'} <ArrowUpRight size={14} />
              </Link>
              <button className="pill-btn ghost" onClick={onLogout}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login?mode=admin" className="pill-btn ghost hide-sm">
                Admin
              </Link>
              <Link to="/login" className="pill-btn ghost hide-sm">
                Existing Account Sign In
              </Link>
              <Link to="/register" className="pill-btn light">
                Request Access <ArrowUpRight size={14} />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="hero-stage">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-grid-lines" aria-hidden="true" />

        <div className="hero-light-layout">
          <div className="hero-light-video">
            <FeaturedVideoPreview item={featuredVideo} />
          </div>
          <div className="hero-light-caption">
            <div className="mono-eyebrow">CENTRE FOR AI &amp; HIGH-PERFORMANCE COMPUTING</div>
            <h1 className="hero-light-title">
              NVIDIA POWERED <span>AI LAB</span>
            </h1>
            <h2 className="hero-light-tagline">
              Building what&apos;s next. <span>Compute everywhere.</span>
            </h2>
            <p className="hero-light-subtitle">
              Aditya University proudly establishes the first Centre for Artificial Intelligence in
              collaboration with NVIDIA, a global leader in AI and GPU-accelerated computing.
            </p>
            <p className="hero-light-subtitle">
              This world-class facility is powered by the cutting-edge NVIDIA DGX B200 AI
              supercomputer, featuring 8 GPUs and 1.4 TB of GPU memory, designed to push the
              boundaries of research, innovation, and real-world problem-solving. The Centre serves
              as a technological powerhouse for students, researchers, and faculty, enabling them
              to work on advanced AI models, deep learning, data analytics, and scientific
              simulations at unparalleled speeds.
            </p>
            <div className="hero-cta-row">
              {user ? (
                <Link to="/portal" className="pill-btn light lg">
                  Open {user.role === 'Admin' ? 'Admin Console' : 'My Workspace'} <ArrowUpRight size={16} />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="pill-btn light lg">
                    Request Access <ArrowUpRight size={16} />
                  </Link>
                  <Link to="/login" className="pill-btn ghost lg">
                    Existing Account Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="hero-inner hero-dark-layout">
          <div className="hero-co-badge">
            <PartnerLockup compact />
            <span className="co-divider" />
            <span className="mono-chip">SURAMPALEM CAMPUS</span>
          </div>

          <div className="mono-eyebrow">
            CENTRE FOR AI &amp; HIGH-PERFORMANCE COMPUTING
          </div>

          <h1 className="hero-monumental" aria-label="NVIDIA x ADITYA COE">
            NVIDIA<span className="hero-underscore">_</span>COE
          </h1>

          <div className="hero-lime-rule" aria-hidden="true" />

          <h2 className="hero-tagline">
            Building what&apos;s next. <span className="lime-text">Compute everywhere.</span>
          </h2>

          <p className="hero-subtitle">
            Advancing AI research, deep learning, and accelerated computing across Aditya University,
            ACET, AEC, and Aditya College of Pharmacy — powered by 8x NVIDIA DGX B200 GPUs and
            NVIDIA AI Enterprise.
          </p>

          <div className="hero-cta-row">
            {user ? (
              <Link to="/portal" className="pill-btn light lg">
                Open {user.role === 'Admin' ? 'Admin Console' : 'My Workspace'} <ArrowUpRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/register" className="pill-btn light lg">
                  Request Access <ArrowUpRight size={16} />
                </Link>
                <Link to="/login" className="pill-btn ghost lg">
                  Existing Account Sign In
                </Link>
              </>
            )}
          </div>

          {/* Exploded DGX B200 Spotlight Card */}
          <div className="hero-preview-card">
            <div className="hero-preview-copy">
              <span className="mono-tag">● NVIDIA DGX B200 · 8X BLACKWELL GPUS</span>
              <h3>The Foundation for Aditya University&apos;s AI Factory</h3>
              <p>
                Running Aura (Nemotron Ultra at <code>aura.adityauniversity.in</code>), student
                JupyterHub workspaces, and faculty research groups in isolated GPU containers.
              </p>
            </div>
            <div className="hero-preview-thumb" onClick={() => setActiveMedia(photos[0] || null)}>
              <img src="/media/dgx-exploded.jpg" alt="NVIDIA DGX B200 Exploded 8x Blackwell GPUs" />
              <span className="thumb-caption">DGX B200 · 1.44 TB HBM3e</span>
            </div>
          </div>
        </div>

        <div className="hero-footer-bar">
          <span className="status-pill">
            <span className="pulse-dot" />
            ADITYA UNIVERSITY · NVIDIA DGX B200 · INSTITUTIONAL PORTAL
          </span>
          <a href="#metrics" className="scroll-cue">
            <span>SCROLL</span>
            <span className="scroll-line" />
          </a>
        </div>
      </section>

      {/* Key Metrics Strip */}
      <section id="metrics" className="section-wrap tight">
        <div className="metrics-strip">
          {HERO_METRICS.map((m) => (
            <div key={m.label} className="metric-card">
              {m.value === null ? (
                showcase ? (
                  <AnimatedMetricValue value={String(showcase.stats.total_users)} />
                ) : (
                  <strong
                    aria-live="polite"
                    aria-label={
                      showcaseError
                        ? 'Live registration count unavailable'
                        : 'Loading live registration count'
                    }
                  >
                    {showcaseError ? '—' : '…'}
                  </strong>
                )
              ) : (
                <AnimatedMetricValue value={m.value} />
              )}
              <span>{m.label}</span>
              <small>
                {m.value === null && showcaseError
                  ? 'Live count unavailable'
                  : m.note}
              </small>
            </div>
          ))}
        </div>
        {showcase && (
          <div className="live-telemetry-bar">
            <span>LIVE PORTAL TELEMETRY</span>
            <span>·</span>
            <b>{showcase.stats.total_users}</b> Approved Registrations
            <span>·</span>
            <b>{showcase.stats.total_projects}</b> Live Portal Submissions
            <span>·</span>
            <b>{showcase.stats.total_videos}</b> Published Centre Videos
          </div>
        )}
      </section>

      {!dark && (
        <section className="student-journey" aria-labelledby="student-journey-title">
          <div className="student-journey-copy">
            <div className="mono-eyebrow">FOR ADITYA STUDENTS, FACULTY &amp; RESEARCH SCHOLARS</div>
            <h2 id="student-journey-title">
              Take AI <span className="lime-text">beyond the classroom.</span>
            </h2>
            <p>
              Apply for NVIDIA DLI workshops, faculty-guided projects, and coordinator-reviewed
              access to DGX B200 computing.
            </p>
            <div className="student-journey-benefits">
              <div><Sparkles size={18} /><span>NVIDIA DLI workshops</span></div>
              <div><Users size={18} /><span>Faculty-guided projects</span></div>
              <div><Cpu size={18} /><span>DGX B200 compute access</span></div>
            </div>
            <div className="student-journey-actions">
              <Link to="/register" className="pill-btn light lg">
                Apply for access <ArrowUpRight size={16} />
              </Link>
              <a href="#research" className="pill-btn ghost lg">Explore research</a>
            </div>
            <p className="student-journey-note">
              Use your Aditya University email and institutional ID. Centre access requires
              coordinator approval.
            </p>
          </div>

          <div className="student-journey-proof">
            <img
              src="/media/nvidia-dli-workshop-05.jpeg"
              alt="Aditya University students and faculty at an NVIDIA DLI deep learning workshop"
              loading="lazy"
            />
            <div className="student-journey-credential">
              <div>
                <span className="mono-tag">FACULTY NVIDIA DLI CREDENTIAL</span>
                <strong>Fundamentals of Deep Learning</strong>
                <small>Certificate of Competency · Dr. Chandrasekhar Tadi · Jan 2026</small>
              </div>
              <a href="/docs/nvidia-dli-certificate.pdf" target="_blank" rel="noreferrer">
                View certificate <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </section>
      )}

      {/* THE CENTRE */}
      <section id="centre" className="section-wrap">
        <div className="section-split">
          <div>
            <div className="mono-eyebrow">RESEARCH. COMPUTE. CREATE.</div>
            <h2 className="section-title">
              Where ambitious ideas meet <span className="lime-text">compute.</span>
            </h2>
          </div>
          <div className="section-lead">
            <p>
              Installed in the Aditya University datacentre and coordinated by Dr. T. Chandrasekhar
              alongside the IT Infrastructure team, the Centre enables private, on-campus AI
              development, JupyterHub labs, and GPU-accelerated research across every campus discipline.
            </p>
            <div className="inline-links">
              <a
                href="https://www.adityauniversity.in/"
                target="_blank"
                rel="noreferrer"
                className="text-link"
              >
                Explore Aditya University <ExternalLink size={14} />
              </a>
              <a
                href="https://www.nvidia.com/en-in/"
                target="_blank"
                rel="noreferrer"
                className="text-link"
              >
                Explore NVIDIA India <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </div>

        <div className="centre-banner">
          <img src="/media/lab-lecture.png" alt="Aditya University AI and HPC Lab Session" />
          <div className="centre-banner-overlay">
            <span className="mono-tag">01 — AI &amp; HPC ECOSYSTEM · HANDS-ON INSTRUCTION</span>
            <span>ADITYA UNIVERSITY · SURAMPALEM</span>
          </div>
        </div>

        <div className="three-col">
          <div className="glass-card">
            <div className="card-icon"><Sparkles size={20} /></div>
            <h3>Aura On-Campus AI</h3>
            <p>
              Powers <code>aura.adityauniversity.in</code> using NVIDIA Nemotron Ultra on 4 dedicated
              B200 GPUs — keeping university prompts and research data strictly on campus.
            </p>
          </div>
          <div className="glass-card">
            <div className="card-icon"><Cpu size={20} /></div>
            <h3>Containerized GPU Workspaces</h3>
            <p>
              Isolated Docker containers with fixed GPUs, /raid storage, JupyterLab, and live Grafana,
              DCGM &amp; Splunk observability.
            </p>
          </div>
          <div className="glass-card">
            <div className="card-icon"><Users size={20} /></div>
            <h3>Multi-Campus Community</h3>
            <p>
              Supporting students, PhD scholars, and faculty across Aditya University, ACET, AEC, and
              Aditya College of Pharmacy.
            </p>
          </div>
        </div>
      </section>

      {/* COMPUTE INFRASTRUCTURE */}
      <section id="infrastructure" className="section-wrap">
        <div className="section-split">
          <div>
            <div className="mono-eyebrow">POWERING THE POSSIBLE</div>
            <h2 className="section-title">
              Meet the <span className="lime-text">DGX B200.</span>
            </h2>
          </div>
          <p className="section-lead">
            An eight-GPU NVIDIA Blackwell system (10U rack-mount, ~30 TB RAID-0 NVMe `/raid` pool,
            14.3 kW redundant power) engineered for LLM training, multimodal research, and inference.
          </p>
        </div>

        <div className="dgx-grid">
          <div className="dgx-visual-card">
            <div className="view-switch-row">
              {([
                ['exploded', 'Exploded 8x GPUs'],
                ['rear', 'Rear I/O & PSUs'],
                ['bays', 'Fan & NVMe Bays'],
                ['gold', 'Gold Bezel'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`pill-btn small-pill ${activeView === key ? 'light' : 'ghost'}`}
                  onClick={() => setActiveView(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className={`dgx-stage-img ${activeView === 'exploded' ? 'dark-bg' : 'light-bg'}`}>
              <img src={hardwareViews[activeView].src} alt={hardwareViews[activeView].label} />
            </div>
            <div className="dgx-badge-foot">
              <span className="mono-tag">{hardwareViews[activeView].label}</span>
              <small>Includes NVIDIA AI Enterprise &amp; Mission Control</small>
            </div>
          </div>

          <div className="dgx-specs-grid">
            {DGX_B200_SPECS.map((s) => (
              <div key={s.label} className="spec-tile">
                <div className="spec-val">
                  <AnimatedMetricValue value={s.value} />{' '}
                  <span className="lime-text">{s.unit}</span>
                </div>
                <div className="spec-lbl">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* GPU Allocation & Technical Docs */}
        <div className="infra-subgrid">
          <div className="glass-card">
            <span className="mono-tag">INSTITUTIONAL GPU ALLOCATION (8 GPUS)</span>
            <h3>Balanced Compute Distribution</h3>
            <div className="alloc-list">
              {GPU_ALLOCATION.map((item) => (
                <div key={item.group} className="alloc-row">
                  <div className="alloc-head">
                    <span>{item.group}</span>
                    <b>
                      <AnimatedMetricValue value={`${item.gpus} (${item.pct}%)`} />
                    </b>
                  </div>
                  <div className="dept-bar">
                    <div className="dept-bar-fill" style={{ width: `${item.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card">
            <span className="mono-tag">OFFICIAL DOCUMENTATION &amp; DATASHEETS</span>
            <h3>System Reference Library</h3>
            <div className="docs-list">
              {REFERENCE_DOCS.map((doc) => (
                <a
                  key={doc.href}
                  href={doc.href}
                  target="_blank"
                  rel="noreferrer"
                  className="doc-link-row"
                >
                  <FileText size={17} className="lime-text shrink-0" />
                  <div>
                    <strong>{doc.title}</strong>
                    <small>{doc.meta}</small>
                  </div>
                  <ExternalLink size={14} className="shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* RESEARCH & INNOVATION */}
      <section id="research" className="section-wrap">
        <div className="section-split">
          <div>
            <div className="mono-eyebrow">IDEAS INTO IMPACT</div>
            <h2 className="section-title">
              Research without <span className="lime-text">boundaries.</span>
            </h2>
          </div>
          <p className="section-lead">
            A multidisciplinary research environment spanning nine AI domains. Select any track to
            explore sample institutional projects and live portal submissions.
          </p>
        </div>

        <div className="domains-grid">
          {RESEARCH_DOMAINS.map((d) => {
            const active = selectedDomain === d.name;
            return (
              <button
                key={d.id}
                type="button"
                className={`domain-card ${active ? 'active' : ''}`}
                onClick={() => setSelectedDomain(active ? 'All' : d.name)}
              >
                <div className="domain-top">
                  <span className="mono-index">{d.id}</span>
                  <ArrowUpRight size={15} />
                </div>
                <h3>{d.name}</h3>
                <p>{d.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="directory-banner">
          <div>
            <span className="mono-tag">PROJECT DIRECTORY</span>
            <h3>Student &amp; faculty research</h3>
            <p>
              25 selected student projects, 25 selected faculty projects, and 8 full-time research
              scholars actively building on the NVIDIA DGX B200.
            </p>
          </div>
          <div className="dir-count">
            <strong>{50 + (showcase?.stats.total_projects || 0)}</strong>
            <span>SELECTED &amp; PORTAL PROJECTS</span>
          </div>
        </div>

        <div className="directory-controls">
          <div className="search-box">
            <Search size={16} />
            <input
              placeholder="Search projects by title, researcher, domain, or stack..."
              value={projectSearch}
              onChange={(e) => setProjectSearch(e.target.value)}
            />
          </div>
          {selectedDomain !== 'All' && (
            <button className="pill-btn ghost" onClick={() => setSelectedDomain('All')}>
              Filter: {selectedDomain} <X size={14} />
            </button>
          )}
          <Link to={user ? '/portal' : '/register'} className="pill-btn outline-lime">
            Submit Your Project <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="projects-mini-grid">
          {filteredProjects.map((p) => (
            <div key={`${p.live ? 'live-' : ''}${p.id}`} className="glass-card">
              <div className="card-row">
                <span className="badge-lime">{p.domain || 'AI Research'}</span>
                <span className="status-chip">{p.status}</span>
              </div>
              <h3>{p.title}</h3>
              <p className="muted">
                {p.owner_name} {p.technologies ? `· ${p.technologies}` : ''}
              </p>
            </div>
          ))}
        </div>
        {!filteredProjects.length && (
          <div className="empty-glass">No matching projects found for this filter.</div>
        )}
      </section>

      {/* WORKSHOPS & ACTIVITIES */}
      <section id="workshops" className="section-wrap">
        <div className="section-split">
          <div>
            <div className="mono-eyebrow">LEARN · BUILD · SHARE · 424+ RECORDED PARTICIPATIONS</div>
            <h2 className="section-title">
              Learning in <span className="lime-text">action.</span>
            </h2>
          </div>
          <p className="section-lead">
            Completed NVIDIA Deep Learning Institute &amp; GPU computing programmes alongside live
            upcoming campus workshops and the 2027 academic roadmap.
          </p>
        </div>

        {showcase && showcase.activities.length > 0 && (
          <div className="upcoming-block">
            <div className="mono-eyebrow">UPCOMING · OPEN FOR REGISTRATION</div>
            <div className="three-col">
              {showcase.activities.map((a) => (
                <div key={a.id} className="glass-card activity-live-card">
                  <div className="card-row">
                    <span className="badge-lime">{a.category || 'Workshop'}</span>
                    <span className="mono-small">{a.registrations} registered</span>
                  </div>
                  <h3>{a.title}</h3>
                  <p>{a.description}</p>
                  <div className="card-meta">
                    <span>{a.activity_date || 'Date TBA'}</span>
                    <span>·</span>
                    <span>{a.venue || 'Aditya University CoE'}</span>
                  </div>
                  <button
                    className="primary small"
                    onClick={() => nav(user ? '/portal' : '/login')}
                  >
                    {user ? 'Manage in Portal' : 'Request Access'} <ArrowUpRight size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="timeline-list">
          {COMPLETED_WORKSHOPS.map((w) => (
            <div key={w.num} className="timeline-row">
              <div className="timeline-num">{w.num}</div>
              <div className="timeline-main">
                <span className="mono-tag">{w.badge}</span>
                <h3>{w.title}</h3>
                <p>{w.summary}</p>
              </div>
              <div className="timeline-meta">
                <strong>{w.date}</strong>
                <span>{w.participants}</span>
              </div>
              <CheckCircle2 size={18} className="lime-text shrink-0" />
            </div>
          ))}
        </div>

        <div className="roadmap-block">
          <div className="mono-eyebrow">PROPOSED ACTIVITIES · 2027 ROADMAP</div>
          <div className="four-col">
            {ROADMAP_2027.map((r) => (
              <div key={r.title} className="glass-card roadmap-card">
                <span className="mono-tag">{r.tag}</span>
                <h3>{r.title}</h3>
                <p>{r.desc}</p>
                <small className="mono-small">{r.note}</small>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HACKATHONS & CHALLENGES */}
      <section id="hackathons" className="section-wrap">
        <div className="hackathon-banner">
          <div className="hack-copy">
            <div className="mono-eyebrow">BUILD · EXPERIMENT · COMPETE</div>
            <h2>
              Ideas deserve a <span className="lime-text">proving ground.</span>
            </h2>
            <p>
              Explore Centre-led hackathons, GPU innovation challenges, and campus AI sprints.
              Coordinators publish announcements and problem statements directly inside the portal.
            </p>
            <div className="hack-actions">
              <Link to={user ? '/portal' : '/register'} className="pill-btn light">
                Join Next Challenge <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
          <div className="hack-emblem">
            <Zap size={44} />
            <strong>INNOVATION STARTS HERE</strong>
            <span>NVIDIA × ADITYA UNIVERSITY</span>
          </div>
        </div>

        {showcase && showcase.announcements.length > 0 && (
          <div className="ann-strip">
            {showcase.announcements.slice(0, 3).map((a) => (
              <div key={a.id} className="glass-card">
                <span className="mono-tag">ANNOUNCEMENT · {a.target_role.toUpperCase()}</span>
                <h3>{a.title}</h3>
                <p>{a.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* COMMUNITY & PARTICIPATION */}
      <section id="departments" className="section-wrap">
        <div className="section-split">
          <div>
            <div className="mono-eyebrow">
              {showcase
                ? `${showcase.stats.total_users} APPROVED MEMBERS · LIVE COUNT`
                : showcaseError
                  ? 'LIVE MEMBER COUNTS UNAVAILABLE'
                  : 'LOADING LIVE MEMBER COUNTS'}
            </div>
            <h2 className="section-title">
              Research is a <span className="lime-text">team effort.</span>
            </h2>
          </div>
          <p className="section-lead">
            Live counts of approved accounts. Research scholars are included with students.
          </p>
        </div>

        <div className="community-count-grid">
          {[
            { label: 'Students', count: showcase?.stats.total_students },
            { label: 'Faculty', count: showcase?.stats.total_faculty },
          ].map(({ label, count }) => {
            const countAvailable = typeof count === 'number';
            const countUnavailable = showcaseError || Boolean(showcase && !countAvailable);
            const displayedCount = countAvailable ? count : countUnavailable ? '—' : '…';
            const share = showcase && countAvailable && showcase.stats.total_users > 0
              ? Math.round((count / showcase.stats.total_users) * 100)
              : 0;
            return (
              <div key={label} className="glass-card community-count-card">
                <span className="dept-name">{label}</span>
                <div aria-live="polite">
                  {countAvailable ? (
                    <AnimatedMetricValue value={String(count)} className="dept-count" />
                  ) : (
                    <strong className="dept-count">{displayedCount}</strong>
                  )}
                </div>
                <small>
                  {countAvailable
                    ? 'Active, approved accounts · live tracking'
                    : countUnavailable
                      ? 'Live count unavailable'
                      : 'Loading live count'}
                </small>
                <div className="dept-bar" aria-hidden="true">
                  <div className="dept-bar-fill" style={{ width: `${share}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* LIFE AT THE CENTRE — VIDEOS & IMAGES GALLERY */}
      <section id="gallery" className="section-wrap gallery-section">
        <div className="section-split">
          <div>
            <div className="mono-eyebrow">HARDWARE, LABS &amp; CENTRE VIDEOS</div>
            <h2 className="section-title">
              Ideas grow <span className="lime-text">together.</span>
            </h2>
          </div>
          <nav className="gallery-filters" aria-label="Gallery sections">
            <a className="pill-btn ghost" href="#gallery">
              All ({videos.length + photos.length})
            </a>
            {videos.length > 0 && (
              <a className="pill-btn ghost" href="#gallery-videos">
                <Film size={14} /> Videos ({videos.length})
              </a>
            )}
            <a className="pill-btn ghost" href="#gallery-photos">
              <Layers size={14} /> Photos ({photos.length})
            </a>
          </nav>
        </div>

        {videos.length > 0 && (
          <div id="gallery-videos" className={`video-showcase-grid ${videos.length === 1 ? 'featured-video-grid' : ''}`}>
            {videos.map((v) => (
              <div key={v.id} className="video-card">
                <div className="video-frame">
                  {videos.length === 1 ? <FeaturedVideoPreview item={v} /> : <MediaRenderer item={v} />}
                </div>
                <div className="video-card-body">
                  <div className="card-row">
                    <span className="mono-tag">{v.category}</span>
                    <button className="text-link" onClick={() => setActiveMedia(v)}>
                      Expand <ArrowUpRight size={13} />
                    </button>
                  </div>
                  <h3>{v.title}</h3>
                  {v.description && <p className="muted">{v.description}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="gallery-rail-controls">
          <span className="gallery-rail-hint">
            {prefersReducedMotion
              ? 'Scroll sideways to explore'
              : 'Photos glide automatically · hover to pause'}
          </span>
          <div className="gallery-rail-buttons">
            <button
              type="button"
              className="gallery-scroll-btn"
              aria-label="Scroll photos left"
              onClick={() => scrollPhotoRail(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="gallery-scroll-btn"
              aria-label="Scroll photos right"
              onClick={() => scrollPhotoRail(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div
          id="gallery-photos"
          className="photo-bento cinematic-rail"
          ref={photoRailRef}
          role="region"
          aria-label="Centre photo gallery. Hover or focus to pause the moving photos."
          tabIndex={0}
        >
          <div className="photo-rail-track">
            {[false, true].map((duplicate) => (
              <div
                key={duplicate ? 'duplicate-photos' : 'photos'}
                className="photo-rail-group"
                aria-hidden={duplicate || undefined}
              >
                {photos.map((img, i) => (
                  <button
                    key={`${img.id}-${i}`}
                    type="button"
                    className={`photo-tile ${i === 0 ? 'tall' : ''}`}
                    onClick={duplicate ? undefined : () => setActiveMedia(img)}
                    tabIndex={duplicate ? -1 : undefined}
                  >
                    <img
                      src={resolveMediaUrl(img.url)}
                      alt={duplicate ? '' : img.title}
                      loading="lazy"
                    />
                    <div className="photo-overlay">
                      <span>{img.category}</span>
                      <strong>{img.title}</strong>
                      <small>VIEW IMAGE ↗</small>
                    </div>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ACCESS & OPPORTUNITIES */}
      <section id="access" className="section-wrap">
        <div className="access-shell">
          <div className="access-left">
            <div className="mono-eyebrow">TAKE THE NEXT STEP</div>
            <h2 className="section-title">
              Make room for your <span className="lime-text">next idea.</span>
            </h2>
            <p className="muted">
              Students and faculty can sign up, submit GPU resource requests, register for NVIDIA DLI
              workshops, and track application status in real time.
            </p>

            <ul className="access-checklist">
              <li><CheckCircle2 size={16} /> Institutional email &amp; roll number onboarding</li>
              <li><CheckCircle2 size={16} /> Coordinator-reviewed DGX B200 container allocation</li>
              <li><CheckCircle2 size={16} /> Live application status &amp; review history tracking</li>
            </ul>

            <form className="track-box" onSubmit={checkStatus}>
              <div className="mono-tag">TRACK AN APPLICATION</div>
              <div className="track-row">
                <input
                  placeholder="Enter Application ID (e.g. APP-2026-0001), Outlook .in email, GPU-1, or PRJ-1"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value)}
                />
                <button className="primary" type="submit">Check status</button>
              </div>
              {refError && <p className="error-msg">{refError}</p>}
              {refResult && <ApplicationTracker app={refResult} compact />}
            </form>
          </div>

          <div className="access-right">
            <div className="mode-tabs">
              <button
                type="button"
                className={`mode-tab ${accessTab === 'student' ? 'active' : ''}`}
                onClick={() => setAccessTab('student')}
              >
                Student Portal
              </button>
              <button
                type="button"
                className={`mode-tab ${accessTab === 'faculty' ? 'active' : ''}`}
                onClick={() => setAccessTab('faculty')}
              >
                Faculty &amp; Admin
              </button>
            </div>

            {accessTab === 'student' ? (
              <div className="access-card-body">
                <h3>Request GPU compute access</h3>
                <p className="muted">
                  Request Centre access to submit DGX B200 GPU requests, enroll in workshops,
                  and share your AI project across the Centre directory.
                </p>
                <div className="access-btn-stack">
                  <Link to="/register" className="primary wide">
                    Request Student / Faculty Access <ArrowUpRight size={15} />
                  </Link>
                  <Link to="/login" className="secondary wide">
                    Already approved? Sign In
                  </Link>
                </div>
              </div>
            ) : (
              <div className="access-card-body">
                <h3>Faculty Research &amp; Admin Governance</h3>
                <p className="muted">
                  Faculty members can guide projects and request dedicated compute. Centre administrators
                  can approve GPU allocations, upload Centre videos, and export reports.
                </p>
                <div className="access-btn-stack">
                  <Link to="/login?mode=admin" className="primary wide">
                    Admin Console Login <ArrowUpRight size={15} />
                  </Link>
                  <Link to="/register" className="secondary wide">
                    Request Faculty / Scholar Access
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Clean Single-Line Footer */}
      <footer className="pub-footer-simple">
        <div className="footer-brand">
          <PartnerLockup compact />
          {!dark && (
            <div className="footer-brand-copy">
              <strong>NVIDIA Centre of Excellence</strong>
              <span>AI &amp; High-Performance Computing</span>
            </div>
          )}
        </div>
        <div className="footer-address">
          <strong>Aditya Nagar, ADB Road, Surampalem</strong>
          <span>Kakinada District, Andhra Pradesh 533437</span>
          <a href="tel:+919999776661">+91 9999 776661</a>
          <a href="mailto:info@adityauniversity.in">info@adityauniversity.in</a>
        </div>
        <div className="footer-credits">
          <span className="mono-tag">DEVELOPED BY</span>
          <div className="developer-grid">
            <div className="developer-card">
              <strong>S.N.V. Sashank Reddy</strong>
              <div className="developer-links">
                <a href="https://www.linkedin.com/in/sashankreddysathi/" target="_blank" rel="noreferrer">LinkedIn</a>
                <a href="https://github.com/Sashank096" target="_blank" rel="noreferrer">GitHub</a>
              </div>
            </div>
            <div className="developer-card">
              <strong>M.V. Manikanta Reddy</strong>
              <div className="developer-links">
                <a href="https://www.linkedin.com/in/manikanta-reddy-mv-7a130a375/" target="_blank" rel="noreferrer">LinkedIn</a>
                <a href="https://github.com/MVManikantaReddy" target="_blank" rel="noreferrer">GitHub</a>
              </div>
            </div>
          </div>
        </div>
        <span className="footer-copyright">© {new Date().getFullYear()} NVIDIA Centre of Excellence · Aditya University</span>
      </footer>

      {/* Lightbox Modal */}
      {activeMedia && (
        <div className="modal-backdrop" onClick={() => setActiveMedia(null)} role="dialog" aria-modal="true">
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span className="mono-tag">{activeMedia.category}</span>
                <h3>{activeMedia.title}</h3>
              </div>
              <button className="icon-btn" onClick={() => setActiveMedia(null)} aria-label="Close modal">
                <X size={18} />
              </button>
            </div>
            <div className="modal-media-wrap">
              <MediaRenderer item={activeMedia} autoPlay />
            </div>
            {activeMedia.description && <p className="muted">{activeMedia.description}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
