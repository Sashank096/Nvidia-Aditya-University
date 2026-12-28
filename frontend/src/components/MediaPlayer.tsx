export type MediaItem = {
  id: number;
  title: string;
  description: string;
  media_type: 'video' | 'image';
  source_kind: 'upload' | 'external';
  category: string;
  mime_type?: string;
  file_size?: number;
  url: string;
  external_url?: string;
  is_published: boolean;
  created_at?: string;
};

export function resolveMediaUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/media/')) {
    return url;
  }
  const base = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api').replace(/\/api\/?$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function getEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').trim();
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith('/embed/')) return rawUrl;
    }
    if (u.hostname.includes('drive.google.com')) {
      const m = u.pathname.match(/\/file\/d\/([^/]+)/);
      if (m?.[1]) return `https://drive.google.com/file/d/${m[1]}/preview`;
    }
  } catch {
    return null;
  }
  return null;
}

export function MediaRenderer({ item, autoPlay = false }: { item: MediaItem; autoPlay?: boolean }) {
  if (item.media_type === 'image') {
    return (
      <img
        src={resolveMediaUrl(item.url)}
        alt={item.title}
        className="media-el"
        loading="lazy"
      />
    );
  }

  if (item.source_kind === 'upload') {
    return (
      <video
        src={resolveMediaUrl(item.url)}
        controls
        autoPlay={autoPlay}
        muted={autoPlay}
        playsInline
        preload="metadata"
        className="media-el"
      />
    );
  }

  const embed = getEmbedUrl(item.external_url || item.url);
  if (embed) {
    return (
      <iframe
        src={embed}
        title={item.title}
        className="media-iframe"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    );
  }

  return (
    <video
      src={resolveMediaUrl(item.url)}
      controls
      autoPlay={autoPlay}
      muted={autoPlay}
      playsInline
      preload="metadata"
      className="media-el"
    />
  );
}
