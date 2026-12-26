export const MARQUEE_ITEMS = [
  'AI & HIGH-PERFORMANCE COMPUTING',
  'NVIDIA DGX B200',
  'AURA · AURA.ADITYAUNIVERSITY.IN',
  'GENERATIVE AI & LLMS',
  'DEEP LEARNING',
  'ADITYA UNIVERSITY · SURAMPALEM',
  'RESEARCH & GPU ACCESS',
];

export const HERO_METRICS = [
  { value: '08', label: 'NVIDIA B200 GPUs', note: 'Blackwell architecture' },
  { value: '1.44 TB', label: 'GPU Memory', note: '1,440 GB HBM3e · 64 TB/s' },
  { value: '494', label: 'Registered Users', note: '290 students · 204 faculty (+20.8%)' },
  { value: '50', label: 'Selected Projects', note: '25 student · 25 faculty tracks' },
  { value: '08', label: 'Research Scholars', note: 'Full-time GPU allocation' },
];

export const DGX_B200_SPECS = [
  { value: '08', unit: 'GPUs', label: 'NVIDIA Blackwell B200 GPUs' },
  { value: '1,440', unit: 'GB', label: 'HBM3e Memory · 64 TB/s Bandwidth' },
  { value: '14.4', unit: 'TB/s', label: '5th-Gen NVLink Interconnect' },
  { value: '72 / 144', unit: 'PFLOPS', label: 'FP8 Training / FP4 Inference' },
  { value: '112', unit: 'Cores', label: '2x Intel Xeon Platinum 8570 · 2 TB RAM' },
  { value: '400', unit: 'Gb/s', label: '8x ConnectX-7 Ports · InfiniBand / Ethernet' },
];

export const GPU_ALLOCATION = [
  { group: 'T-Hub & Aura Platform (Nemotron Ultra)', gpus: '5 GPUs', pct: 62.5 },
  { group: 'Student Cohort & JupyterHub', gpus: '1 GPU', pct: 12.5 },
  { group: 'Faculty Research Workspaces', gpus: '1 GPU', pct: 12.5 },
  { group: "Vice-Chancellor's Project", gpus: '1 GPU', pct: 12.5 },
];

export const REFERENCE_DOCS = [
  {
    title: 'Aditya University — DGX B200 Overview',
    meta: '8-page institutional report · Architecture, Aura LLM & 256+ cohort',
    href: '/docs/aditya-dgx-b200-overview.pdf',
  },
  {
    title: 'NVIDIA DGX B200 Datasheet',
    meta: 'Official technical specifications, Mission Control & Run:ai stack',
    href: '/docs/nvidia-dgx-b200-datasheet.pdf',
  },
  {
    title: 'DGX B200 — AI Factory Foundation',
    meta: 'Hardware exploded view & enterprise AI platform architecture',
    href: '/docs/nvidia-dgx-b200-ai-factory.pdf',
  },
];

export const RESEARCH_DOMAINS = [
  { id: '01', name: 'Generative AI', desc: 'Creation and synthesis with modern generative foundation models.' },
  { id: '02', name: 'Large Language Models', desc: 'Language understanding, QLoRA tuning, reasoning, and campus RAG.' },
  { id: '03', name: 'Computer Vision', desc: 'Defect detection, OCR pipelines, and high-resolution scene understanding.' },
  { id: '04', name: 'Healthcare AI', desc: 'Clinical assistants, pathology microscopy, and Alzheimer’s modeling.' },
  { id: '05', name: 'Cybersecurity', desc: 'IoT intrusion detection and self-hosted campus security analysis.' },
  { id: '06', name: 'Deep Learning', desc: 'Neural architectures, biomedical signal analysis, and optimization.' },
  { id: '07', name: 'Quantum Computing', desc: 'Quantum machine learning, Qiskit simulation, and disaster routing.' },
  { id: '08', name: 'Multimodal AI', desc: 'Unified reasoning across text, vision, speech, and document streams.' },
  { id: '09', name: 'Weather & Disaster Prediction', desc: 'Predictive modeling and drone-assisted environmental resilience.' },
];

export const SAMPLE_PROJECTS = [
  {
    id: 'S-01',
    title: 'Offline Clinical AI Assistant (MedGemma 4B)',
    owner_name: 'Takwana Daniel Mukushwa · ACET, CSE',
    domain: 'Healthcare AI',
    technologies: 'LoRA · MedGemma 4B · Speech · WHO/MSF KB',
    status: 'Selected Student Project',
  },
  {
    id: 'S-02',
    title: 'SLM Maths Tutor via Reinforcement Learning',
    owner_name: 'Romeo Mhakayakora · ACET, CSE',
    domain: 'Large Language Models',
    technologies: 'RL · OpenMathInstruct-2 (14M)',
    status: 'Selected Student Project',
  },
  {
    id: 'S-03',
    title: 'THEORIA — Scientific Hypothesis LLM Engine',
    owner_name: 'Gurugubelli Rajesh · AEC, AI & ML',
    domain: 'Generative AI',
    technologies: 'LLM · arXiv · Semantic Scholar',
    status: 'Selected Student Project',
  },
  {
    id: 'S-04',
    title: 'CreatorOS — Multimodal Avatar & Media AI',
    owner_name: 'Dhanushkoti Chukka · ACET, CSE',
    domain: 'Multimodal AI',
    technologies: 'Video/Image Gen · TTS/STT · Lip-Sync',
    status: 'Selected Student Project',
  },
  {
    id: 'S-05',
    title: 'Medical Lab Report OCR & Patient Explainer',
    owner_name: 'Padala Mohana Surya Prakash Reddy · AU, AI & ML',
    domain: 'Computer Vision',
    technologies: 'OCR · Document Parsing · LLM',
    status: 'Selected Student Project',
  },
  {
    id: 'S-06',
    title: 'Triple-Negative Breast Cancer Microscopy AI',
    owner_name: 'Bunga Amarendra Babu (PhD) · AU Pharmacy',
    domain: 'Healthcare AI',
    technologies: 'Bio-Imaging · Deep Learning',
    status: 'PhD Research',
  },
  {
    id: 'F-01',
    title: 'IoT Intrusion Detection on CICIoT2023 (46.7M)',
    owner_name: 'V. Shalem Teja · AU, AI & ML',
    domain: 'Cybersecurity',
    technologies: 'CICIoT2023 · GPU Telemetry ML',
    status: 'Faculty Project',
  },
  {
    id: 'F-02',
    title: 'Drone Disaster Management & Quantum ML',
    owner_name: 'Karampudi Koteswara Rao · AU, Computer Apps',
    domain: 'Quantum Computing',
    technologies: 'Quantum Algorithms · Disaster Routing',
    status: 'Faculty Project',
  },
  {
    id: 'F-03',
    title: "Alzheimer's Biomedical & Molecular Modeling",
    owner_name: 'Gurajapu Sai Sandhya · Aditya College of Pharmacy',
    domain: 'Healthcare AI',
    technologies: 'Molecular AI · Biomedical Data',
    status: 'Faculty Project',
  },
];

export const COMPLETED_WORKSHOPS = [
  {
    num: '01',
    badge: 'FIRST PHASE TRAINING · COMPLETED',
    title: 'NVIDIA-DLI Fundamentals of Deep Learning',
    summary: 'NVIDIA Deep Learning Institute training programme organised by the Department of AI & ML for students and faculty.',
    date: '23–24 January 2026',
    participants: '208 participants',
  },
  {
    num: '02',
    badge: 'SECOND PHASE TRAINING · COMPLETED',
    title: 'Generative AI Training Programme',
    summary: 'Faculty-focused training programme on Generative AI organised by the Department of Information Technology (IT).',
    date: 'Institutional Cohort',
    participants: '108 faculty members',
  },
  {
    num: '03',
    badge: 'FIRST-YEAR STUDENT WORKSHOP · COMPLETED',
    title: 'Hands-on GPU Computing',
    summary: 'First-year student workshop providing hands-on exposure to GPU computing on DGX workflows.',
    date: '20–26 August 2026',
    participants: '108 students',
  },
  {
    num: '04',
    badge: 'GUEST LECTURE · COMPLETED',
    title: 'GPU Computing & AI Applications',
    summary: 'Guest lecture for international students delivered by Resource Person Dr. T. Chandrasekhar.',
    date: '24 October 2026',
    participants: 'International student cohort',
  },
];

export const ROADMAP_2027 = [
  {
    tag: 'FEB 2027 · TENTATIVE',
    title: 'Third Phase Training on Agentic AI',
    desc: 'Faculty intensive on autonomous agents, multi-agent systems, and hands-on agentic workflows.',
    note: 'PROPOSED · SUBJECT TO APPROVAL',
  },
  {
    tag: 'MAY–JUNE 2027 · PROPOSED',
    title: 'Student Internship Programme',
    desc: 'NVIDIA DGX B200 hands-on summer training in AI, Deep Learning, Generative AI, and real-world projects.',
    note: 'PROPOSED · SUBJECT TO APPROVAL',
  },
  {
    tag: '6TH SEMESTER · PROPOSED',
    title: 'Academic Curriculum Integration',
    desc: 'Sixth-semester Deep Learning course integration for GPU labs and AI-based academic projects.',
    note: 'PROPOSED · SUBJECT TO APPROVAL',
  },
  {
    tag: 'POLICY READY · AWAITING APPROVAL',
    title: 'External User Access Policy',
    desc: 'Structured academic and industry partner GPU resource allocation guidelines.',
    note: 'POLICY FORMULATION COMPLETED',
  },
];

export const DEPARTMENT_COHORTS = [
  { name: 'Aditya University (incl. 9 PhD scholars)', count: 187, detail: '158 students · 29 faculty' },
  { name: 'Aditya College of Engg. & Tech (ACET)', count: 43, detail: '39 students · 4 faculty' },
  { name: 'Aditya Engineering College (AEC)', count: 25, detail: '25 students' },
  { name: 'Aditya College of Pharmacy', count: 1, detail: '1 faculty' },
];
