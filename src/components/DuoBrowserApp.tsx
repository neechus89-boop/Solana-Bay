import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  ExternalLink,
  FileText,
  Globe,
  Home,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Search,
  Video,
  X,
} from 'lucide-react';

interface SearchSource {
  title: string;
  uri: string;
  domain: string;
  snippet: string;
  thumbnail?: string;
  videoId?: string;
  channel?: string;
}

interface KnowledgeCard {
  title: string;
  description: string;
  extract: string;
  thumbnail?: string;
  url: string;
}

interface SearchResultPayload {
  query: string;
  mode: 'all' | 'news' | 'videos';
  knowledgeCard: KnowledgeCard | null;
  sources: SearchSource[];
  videos: SearchSource[];
  searchQueries: string[];
}

interface ReaderPagePayload {
  title: string;
  description: string;
  finalUrl: string;
  domain: string;
  iframeAllowed: boolean;
  blocks: { kind: 'h' | 'p'; text: string }[];
  links: { text: string; href: string }[];
}

type HistoryEntry =
  | { kind: 'newtab'; label: string }
  | { kind: 'search'; query: string; mode: 'all' | 'news' | 'videos'; label: string }
  | { kind: 'video'; videoId: string; title: string; channel?: string; label: string; relatedQuery?: string }
  | { kind: 'web'; url: string; label: string; viewMode: 'frame' | 'reader' };

interface BrowserTab {
  id: string;
  history: HistoryEntry[];
  index: number;
}

const QUICK_BOOKMARKS = [
  { label: 'YouTube', url: 'https://www.youtube.com', color: '#dc2626', abbr: 'YT' },
  { label: 'Wikipedia', url: 'https://en.m.wikipedia.org/wiki/Main_Page', color: '#27272a', abbr: 'W' },
  { label: 'Hacker News', url: 'https://news.ycombinator.com', color: '#ea580c', abbr: 'Y' },
  { label: 'BBC News', url: 'https://www.bbc.com/news', color: '#b91c1c', abbr: 'B' },
  {
    label: 'Live Map',
    url: 'https://www.openstreetmap.org/export/embed.html?bbox=-118.5,33.9,-118.1,34.15&layer=mapnik',
    color: '#15803d',
    abbr: 'M',
  },
  { label: 'GitHub', url: 'https://github.com/trending', color: '#18181b', abbr: 'G' },
];

const TRENDING_GOOGLE_SEARCHES = [
  'Lamborghini Revuelto',
  'SpaceX Starship',
  'Honda Activa 6G',
  'GTA VI trailer',
  'Formula 1 highlights',
  'Music hits 2026',
];

function looksLikeUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.includes(' ')) return false;
  if (/^https?:\/\//i.test(s)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(s);
}

function normalizeUrl(raw: string): string {
  const s = raw.trim();
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

function getDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function extractYouTubeVideoId(urlStr: string): string | null {
  try {
    const u = new URL(normalizeUrl(urlStr));
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[A-Za-z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    // not a valid URL
  }
  return null;
}

function isYouTubeHomeOrSearch(urlStr: string): { isYt: boolean; query?: string } {
  try {
    const u = new URL(normalizeUrl(urlStr));
    const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtube.com') {
      const q = u.searchParams.get('search_query');
      return { isYt: true, query: q || 'trending cars music gaming' };
    }
  } catch {
    // ignore
  }
  return { isYt: false };
}

export function DuoBrowserApp() {
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: 'tab_1', history: [{ kind: 'newtab', label: 'Google' }], index: 0 },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab_1');
  const [showTabSwitcher, setShowTabSwitcher] = useState(false);

  const [addressInput, setAddressInput] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchCache, setSearchCache] = useState<Record<string, SearchResultPayload>>({});
  const [pageCache, setPageCache] = useState<Record<string, ReaderPagePayload>>({});
  const [bookmarks, setBookmarks] = useState<{ label: string; url: string }[]>([]);
  const [frameReloadKey, setFrameReloadKey] = useState(0);
  const [useNoCookieHost, setUseNoCookieHost] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const currentEntry = activeTab.history[activeTab.index] || { kind: 'newtab', label: 'Google' };

  // Live free Google Autocomplete suggestions while typing
  useEffect(() => {
    const q = addressInput.trim();
    if (!showSuggestions || q.length < 2 || looksLikeUrl(q)) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const resp = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`);
        if (!resp.ok) return;
        const data = (await resp.json()) as { suggestions?: string[] };
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions.slice(0, 5) : []);
      } catch {
        setSuggestions([]);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [addressInput, showSuggestions]);

  const pushEntry = (entry: HistoryEntry) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const sliced = t.history.slice(0, t.index + 1);
        return { ...t, history: [...sliced, entry], index: sliced.length };
      })
    );
  };

  const replaceCurrentEntry = (entry: HistoryEntry) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const copy = [...t.history];
        copy[t.index] = entry;
        return { ...t, history: copy };
      })
    );
  };

  const openVideoPlayer = (
    videoId: string,
    title: string,
    channel?: string,
    relatedQuery?: string,
    pushToHistory = true
  ) => {
    setErrorMsg(null);
    setShowSuggestions(false);
    setUseNoCookieHost(false);
    setAddressInput(`https://youtube.com/watch?v=${videoId}`);
    const entry: HistoryEntry = {
      kind: 'video',
      videoId,
      title,
      channel,
      label: title,
      relatedQuery,
    };
    if (pushToHistory) pushEntry(entry);
    else replaceCurrentEntry(entry);
  };

  const runGoogleSearch = async (
    query: string,
    mode: 'all' | 'news' | 'videos' = 'all',
    pushToHistory = true
  ) => {
    const clean = query.trim();
    if (!clean) return;
    setErrorMsg(null);
    setShowSuggestions(false);
    setSuggestions([]);
    setAddressInput(clean);
    const cacheKey = `${mode}::${clean.toLowerCase()}`;

    const entry: HistoryEntry = {
      kind: 'search',
      query: clean,
      mode,
      label: `${clean} - Google`,
    };
    if (pushToHistory) pushEntry(entry);
    else replaceCurrentEntry(entry);

    if (searchCache[cacheKey]) return;

    setLoading(true);
    try {
      const resp = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: clean, mode }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Web search request failed.');
      }
      setSearchCache((prev) => ({
        ...prev,
        [cacheKey]: {
          query: clean,
          mode,
          knowledgeCard: data.knowledgeCard ?? null,
          sources: Array.isArray(data.sources) ? data.sources : [],
          videos: Array.isArray(data.videos) ? data.videos : [],
          searchQueries: Array.isArray(data.searchQueries) ? data.searchQueries : [],
        },
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach web search.');
    } finally {
      setLoading(false);
    }
  };

  const openWebUrl = async (
    rawUrl: string,
    preferredMode?: 'frame' | 'reader',
    pushToHistory = true,
    customLabel?: string
  ) => {
    // Route YouTube video URLs straight to our native un-sandboxed YouTube player
    const ytId = extractYouTubeVideoId(rawUrl);
    if (ytId) {
      openVideoPlayer(ytId, customLabel || 'YouTube Video', 'YouTube', undefined, pushToHistory);
      return;
    }

    // Route youtube.com homepage/search straight into live playable Videos search
    const ytCheck = isYouTubeHomeOrSearch(rawUrl);
    if (ytCheck.isYt) {
      void runGoogleSearch(ytCheck.query || 'trending videos', 'videos', pushToHistory);
      return;
    }

    const finalTarget = normalizeUrl(rawUrl);
    const domain = getDomainLabel(finalTarget);
    setErrorMsg(null);
    setShowSuggestions(false);
    setAddressInput(finalTarget);

    const isEmbedNative =
      finalTarget.includes('openstreetmap.org/export/embed') ||
      finalTarget.includes('wikipedia.org');

    const initialViewMode: 'frame' | 'reader' =
      preferredMode || (isEmbedNative ? 'frame' : 'reader');

    const entry: HistoryEntry = {
      kind: 'web',
      url: finalTarget,
      label: customLabel || domain,
      viewMode: initialViewMode,
    };
    if (pushToHistory) pushEntry(entry);
    else replaceCurrentEntry(entry);

    if (initialViewMode === 'frame' && isEmbedNative) return;

    if (pageCache[finalTarget]) {
      const cached = pageCache[finalTarget];
      if (!preferredMode && cached.iframeAllowed && isEmbedNative) {
        replaceCurrentEntry({ ...entry, label: cached.title || domain, viewMode: 'frame' });
      }
      return;
    }

    setLoading(true);
    try {
      const resp = await fetch('/api/browse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: finalTarget }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not load website.');
      }
      const payload: ReaderPagePayload = {
        title: data.title || domain,
        description: data.description || '',
        finalUrl: data.finalUrl || finalTarget,
        domain: data.domain || domain,
        iframeAllowed: Boolean(data.iframeAllowed),
        blocks: Array.isArray(data.blocks) ? data.blocks : [],
        links: Array.isArray(data.links) ? data.links : [],
      };
      setPageCache((prev) => ({ ...prev, [finalTarget]: payload }));
      replaceCurrentEntry({
        kind: 'web',
        url: finalTarget,
        label: payload.title || domain,
        viewMode:
          preferredMode ||
          (payload.blocks.length === 0 && payload.iframeAllowed ? 'frame' : 'reader'),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load website.');
    } finally {
      setLoading(false);
    }
  };

  const handleOmniboxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = addressInput.trim();
    if (!val) return;
    if (looksLikeUrl(val)) {
      void openWebUrl(val);
    } else {
      void runGoogleSearch(val, currentEntry.kind === 'search' ? currentEntry.mode : 'all');
    }
  };

  const getAddressForEntry = (entry: HistoryEntry): string => {
    if (entry.kind === 'search') return entry.query;
    if (entry.kind === 'web') return entry.url;
    if (entry.kind === 'video') return `https://youtube.com/watch?v=${entry.videoId}`;
    return '';
  };

  const goBack = () => {
    if (activeTab.index <= 0) return;
    const prevIdx = activeTab.index - 1;
    const prevEntry = activeTab.history[prevIdx];
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, index: prevIdx } : t)));
    setErrorMsg(null);
    setShowSuggestions(false);
    setAddressInput(getAddressForEntry(prevEntry));
  };

  const goForward = () => {
    if (activeTab.index >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.index + 1;
    const nextEntry = activeTab.history[nextIdx];
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, index: nextIdx } : t)));
    setErrorMsg(null);
    setShowSuggestions(false);
    setAddressInput(getAddressForEntry(nextEntry));
  };

  const goHome = () => {
    setErrorMsg(null);
    setShowSuggestions(false);
    setAddressInput('');
    pushEntry({ kind: 'newtab', label: 'Google' });
  };

  const handleReload = () => {
    if (currentEntry.kind === 'search') {
      const key = `${currentEntry.mode}::${currentEntry.query.toLowerCase()}`;
      setSearchCache((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      void runGoogleSearch(currentEntry.query, currentEntry.mode, false);
    } else if (currentEntry.kind === 'video') {
      setFrameReloadKey((k) => k + 1);
    } else if (currentEntry.kind === 'web') {
      if (currentEntry.viewMode === 'frame') {
        setFrameReloadKey((k) => k + 1);
      } else {
        setPageCache((prev) => {
          const copy = { ...prev };
          delete copy[currentEntry.url];
          return copy;
        });
        void openWebUrl(currentEntry.url, 'reader', false);
      }
    }
  };

  const createNewTab = () => {
    const id = `tab_${Date.now()}`;
    setTabs((prev) => [...prev, { id, history: [{ kind: 'newtab', label: 'Google' }], index: 0 }]);
    setActiveTabId(id);
    setAddressInput('');
    setErrorMsg(null);
    setShowTabSwitcher(false);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      setTabs([{ id: 'tab_1', history: [{ kind: 'newtab', label: 'Google' }], index: 0 }]);
      setActiveTabId('tab_1');
      setAddressInput('');
      setShowTabSwitcher(false);
      return;
    }
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTabId === id) {
      const next = remaining[remaining.length - 1];
      setActiveTabId(next.id);
      setAddressInput(getAddressForEntry(next.history[next.index]));
    }
  };

  const toggleBookmark = () => {
    if (currentEntry.kind !== 'web') return;
    const exists = bookmarks.some((b) => b.url === currentEntry.url);
    if (exists) {
      setBookmarks((prev) => prev.filter((b) => b.url !== currentEntry.url));
    } else {
      setBookmarks((prev) =>
        [{ label: currentEntry.label.slice(0, 22), url: currentEntry.url }, ...prev].slice(0, 8)
      );
    }
  };

  const isBookmarked =
    currentEntry.kind === 'web' && bookmarks.some((b) => b.url === currentEntry.url);

  const activeSearchData =
    currentEntry.kind === 'search'
      ? searchCache[`${currentEntry.mode}::${currentEntry.query.toLowerCase()}`]
      : undefined;

  const activeReaderData =
    currentEntry.kind === 'web' ? pageCache[currentEntry.url] : undefined;

  // Related videos to show under the video player
  const relatedVideosForPlayer: SearchSource[] =
    currentEntry.kind === 'video' && currentEntry.relatedQuery
      ? (
          searchCache[`videos::${currentEntry.relatedQuery.toLowerCase()}`]?.videos ||
          searchCache[`all::${currentEntry.relatedQuery.toLowerCase()}`]?.videos ||
          []
        ).filter((v) => v.videoId && v.videoId !== currentEntry.videoId)
      : [];

  return (
    <div className="flex flex-col h-full min-h-0 gap-1.5 relative">
      {/* Top Browser Navigation & Omnibox Bar */}
      <div className="flex items-center gap-1 shrink-0 relative z-20">
        <button
          type="button"
          onClick={goBack}
          disabled={activeTab.index <= 0}
          className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-35 flex items-center justify-center text-zinc-200 shrink-0"
          aria-label="Back"
        >
          <ArrowLeft className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={goForward}
          disabled={activeTab.index >= activeTab.history.length - 1}
          className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/15 disabled:opacity-35 flex items-center justify-center text-zinc-200 shrink-0"
          aria-label="Forward"
        >
          <ArrowRight className="w-3 h-3" />
        </button>

        <form onSubmit={handleOmniboxSubmit} className="flex-1 min-w-0 relative flex items-center">
          <span className="absolute left-2 text-zinc-400 pointer-events-none">
            {currentEntry.kind === 'web' || currentEntry.kind === 'video' ? (
              <Lock className="w-2.5 h-2.5 text-emerald-400" />
            ) : (
              <Search className="w-2.5 h-2.5 text-sky-400" />
            )}
          </span>
          <input
            type="text"
            value={addressInput}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => window.setTimeout(() => setShowSuggestions(false), 160)}
            onChange={(e) => {
              setAddressInput(e.target.value);
              setShowSuggestions(true);
            }}
            placeholder="Search Google, videos, or URL..."
            className="w-full rounded-full bg-white/10 border border-white/15 pl-6 pr-6 py-1 text-[10px] text-white placeholder:text-zinc-400 focus:outline-none focus:border-sky-400/70"
          />
          {addressInput && (
            <button
              type="button"
              onClick={() => {
                setAddressInput('');
                setSuggestions([]);
              }}
              className="absolute right-1.5 text-zinc-400 hover:text-white"
              aria-label="Clear address bar"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          )}

          {/* Live Google Autocomplete Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 rounded-xl bg-zinc-900/98 border border-white/15 shadow-2xl overflow-hidden z-30">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    void runGoogleSearch(s, currentEntry.kind === 'search' ? currentEntry.mode : 'all');
                  }}
                  className="w-full px-2.5 py-1.5 text-left text-[10px] text-zinc-200 hover:bg-white/10 flex items-center gap-1.5 border-b border-white/5 last:border-b-0"
                >
                  <Search className="w-2.5 h-2.5 text-[#4285F4] shrink-0" />
                  <span className="truncate">{s}</span>
                </button>
              ))}
            </div>
          )}
        </form>

        <button
          type="button"
          onClick={handleReload}
          className="w-6 h-6 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center text-zinc-200 shrink-0"
          aria-label="Reload"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-sky-400' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => setShowTabSwitcher((s) => !s)}
          className={`min-w-[22px] h-6 px-1 rounded-lg border text-[9px] font-bold font-mono-tabular flex items-center justify-center shrink-0 ${
            showTabSwitcher
              ? 'bg-sky-500 border-sky-400 text-zinc-950'
              : 'bg-white/8 border-white/20 text-zinc-200 hover:bg-white/15'
          }`}
          title="Tabs"
        >
          {tabs.length}
        </button>
      </div>

      {/* Sub-toolbar for Live Webpage View (Reader vs Live Frame + Bookmark + Home) */}
      {currentEntry.kind === 'web' && !showTabSwitcher && (
        <div className="flex items-center justify-between gap-1 px-0.5 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={goHome}
              className="px-1.5 py-0.5 rounded-md bg-white/8 hover:bg-white/15 text-[9px] text-zinc-300 flex items-center gap-1"
            >
              <Home className="w-2.5 h-2.5" />
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => void openWebUrl(currentEntry.url, 'reader', false)}
              className={`px-1.5 py-0.5 rounded-md text-[9px] font-semibold flex items-center gap-1 ${
                currentEntry.viewMode === 'reader'
                  ? 'bg-sky-500 text-zinc-950'
                  : 'bg-white/8 text-zinc-300'
              }`}
            >
              <FileText className="w-2.5 h-2.5" />
              <span>Reader</span>
            </button>
            <button
              type="button"
              onClick={() => replaceCurrentEntry({ ...currentEntry, viewMode: 'frame' })}
              className={`px-1.5 py-0.5 rounded-md text-[9px] font-semibold flex items-center gap-1 ${
                currentEntry.viewMode === 'frame'
                  ? 'bg-sky-500 text-zinc-950'
                  : 'bg-white/8 text-zinc-300'
              }`}
            >
              <Globe className="w-2.5 h-2.5" />
              <span>Live Frame</span>
            </button>
          </div>
          <button
            type="button"
            onClick={toggleBookmark}
            className="p-1 rounded-md bg-white/8 hover:bg-white/15 text-zinc-200"
            aria-label="Bookmark page"
          >
            <Bookmark className={`w-3 h-3 ${isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`} />
          </button>
        </div>
      )}

      {/* Main Browser Viewport */}
      {showTabSwitcher ? (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Open Tabs ({tabs.length})
            </span>
            <button
              type="button"
              onClick={createNewTab}
              className="px-2 py-0.5 rounded-md bg-sky-500 hover:bg-sky-400 text-zinc-950 text-[9.5px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>New Tab</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {tabs.map((t) => {
              const e = t.history[t.index];
              const isAct = t.id === activeTab.id;
              return (
                <div
                  key={t.id}
                  className={`rounded-xl p-2 border flex flex-col justify-between gap-2 ${
                    isAct
                      ? 'bg-sky-500/18 border-sky-400/60'
                      : 'bg-white/6 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTabId(t.id);
                        setAddressInput(getAddressForEntry(e));
                        setShowTabSwitcher(false);
                      }}
                      className="text-[10px] font-semibold text-white truncate text-left flex-1"
                    >
                      {e.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => closeTab(t.id)}
                      className="text-zinc-400 hover:text-white shrink-0"
                      aria-label="Close tab"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-[8.5px] text-zinc-400 truncate">
                    {e.kind === 'newtab'
                      ? 'Google Search Home'
                      : e.kind === 'search'
                      ? 'Web Search'
                      : e.kind === 'video'
                      ? 'YouTube Video'
                      : e.url}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : currentEntry.kind === 'newtab' ? (
        /* ---------- GOOGLE ENGINE START PAGE ---------- */
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-0.5 pt-2">
          <div className="text-center space-y-2">
            <div className="font-display text-2xl font-bold tracking-tight select-none">
              <span className="text-[#4285F4]">G</span>
              <span className="text-[#EA4335]">o</span>
              <span className="text-[#FBBC05]">o</span>
              <span className="text-[#4285F4]">g</span>
              <span className="text-[#34A853]">l</span>
              <span className="text-[#EA4335]">e</span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!addressInput.trim()) return;
                if (looksLikeUrl(addressInput)) void openWebUrl(addressInput);
                else void runGoogleSearch(addressInput, 'all');
              }}
              className="flex items-center gap-1 rounded-full bg-white/10 border border-white/18 px-2.5 py-1.5"
            >
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="Search web, videos, or enter URL"
                className="flex-1 min-w-0 bg-transparent text-[10.5px] text-white placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded-full bg-[#4285F4] hover:bg-[#3367D6] text-white text-[9.5px] font-semibold shrink-0"
              >
                Search
              </button>
            </form>
          </div>

          {/* Quick Bookmarks Grid */}
          <div>
            <div className="text-[9px] uppercase tracking-wider text-zinc-400 mb-1.5">
              Top Sites & Bookmarks
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                ...bookmarks.map((b) => ({
                  label: b.label,
                  url: b.url,
                  color: '#0284c7',
                  abbr: b.label[0]?.toUpperCase() || 'B',
                })),
                ...QUICK_BOOKMARKS,
              ]
                .slice(0, 6)
                .map((site) => (
                  <button
                    key={site.url}
                    type="button"
                    onClick={() => void openWebUrl(site.url)}
                    className="rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 p-2 flex flex-col items-center gap-1 transition-colors"
                  >
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold text-white shadow"
                      style={{ backgroundColor: site.color }}
                    >
                      {site.abbr}
                    </span>
                    <span className="text-[9px] text-zinc-200 font-medium truncate max-w-full">
                      {site.label}
                    </span>
                  </button>
                ))}
            </div>
          </div>

          {/* Trending Searches */}
          <div>
            <div className="text-[9px] uppercase tracking-wider text-zinc-400 mb-1.5">
              Trending Searches
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TRENDING_GOOGLE_SEARCHES.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void runGoogleSearch(q, 'all')}
                  className="px-2 py-1 rounded-lg bg-white/7 hover:bg-white/14 border border-white/10 text-[9.5px] text-zinc-200 flex items-center gap-1"
                >
                  <Search className="w-2.5 h-2.5 text-[#4285F4] shrink-0" />
                  <span>{q}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : currentEntry.kind === 'video' ? (
        /* ---------- DEDICATED UN-SANDBOXED YOUTUBE VIDEO PLAYER ---------- */
        <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-y-auto pr-0.5">
          <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/15 shrink-0">
            <iframe
              key={`${currentEntry.videoId}_${useNoCookieHost ? 'nc' : 'yt'}_${frameReloadKey}`}
              src={`https://${
                useNoCookieHost ? 'www.youtube-nocookie.com' : 'www.youtube.com'
              }/embed/${currentEntry.videoId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
              title={currentEntry.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>

          <div className="rounded-xl bg-white/6 border border-white/10 p-2 space-y-1.5 shrink-0">
            <div className="text-[11px] font-bold text-white leading-snug">
              {currentEntry.title}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] text-zinc-400 truncate">
                {currentEntry.channel || 'YouTube'}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setUseNoCookieHost((v) => !v)}
                  className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/18 text-[8.5px] text-zinc-200 font-medium"
                >
                  {useNoCookieHost ? 'Standard Player' : 'Alt Player'}
                </button>
                <button
                  type="button"
                  onClick={goHome}
                  className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/18 text-[8.5px] text-zinc-200 font-medium flex items-center gap-1"
                >
                  <Home className="w-2.5 h-2.5" />
                  <span>Home</span>
                </button>
              </div>
            </div>
          </div>

          {/* Up Next Related Videos */}
          {relatedVideosForPlayer.length > 0 && (
            <div className="space-y-1.5 pt-0.5">
              <div className="text-[9px] uppercase tracking-wider text-zinc-400">
                Up Next
              </div>
              {relatedVideosForPlayer.map((vid) => (
                <button
                  key={vid.videoId}
                  type="button"
                  onClick={() =>
                    openVideoPlayer(
                      vid.videoId!,
                      vid.title,
                      vid.channel,
                      currentEntry.relatedQuery,
                      true
                    )
                  }
                  className="w-full rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 overflow-hidden text-left flex gap-2 p-1.5 transition-colors group"
                >
                  <div className="relative w-20 h-12 rounded-lg overflow-hidden bg-zinc-900 shrink-0">
                    {vid.thumbnail && (
                      <img
                        src={vid.thumbnail}
                        alt={vid.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <span className="w-5 h-5 rounded-full bg-red-600/95 flex items-center justify-center">
                        <Play className="w-2.5 h-2.5 text-white fill-white ml-0.5" />
                      </span>
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                    <div className="text-[10px] font-semibold text-white group-hover:text-sky-300 leading-snug line-clamp-2">
                      {vid.title}
                    </div>
                    <div className="text-[8.5px] text-zinc-400 truncate">{vid.snippet}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : currentEntry.kind === 'search' ? (
        /* ---------- LIVE WEB SEARCH RESULTS PAGE (100% FREE, UNLIMITED) ---------- */
        <div className="flex-1 min-h-0 flex flex-col gap-1.5">
          {/* Search Mode Tabs */}
          <div className="flex items-center justify-between border-b border-white/10 pb-1 shrink-0">
            <div className="flex items-center gap-1">
              {(['all', 'videos', 'news'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void runGoogleSearch(currentEntry.query, m, false)}
                  className={`px-2 py-0.5 rounded-md text-[9.5px] font-semibold capitalize ${
                    currentEntry.mode === m
                      ? 'bg-[#4285F4] text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={goHome}
              className="text-[9px] text-zinc-400 hover:text-white flex items-center gap-0.5"
            >
              <Home className="w-2.5 h-2.5" />
              <span>Home</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
            {loading && !activeSearchData && (
              <div className="rounded-xl bg-white/6 border border-white/10 p-4 text-center space-y-1.5">
                <RefreshCw className="w-4 h-4 text-[#4285F4] animate-spin mx-auto" />
                <div className="text-[10px] text-zinc-300">
                  Searching for “{currentEntry.query}”...
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-2.5 text-[10px] text-rose-200">
                {errorMsg}
              </div>
            )}

            {activeSearchData && (
              <>
                {/* Live Wikipedia Knowledge Card */}
                {activeSearchData.knowledgeCard && currentEntry.mode === 'all' && (
                  <button
                    type="button"
                    onClick={() => void openWebUrl(activeSearchData.knowledgeCard!.url, 'frame')}
                    className="w-full text-left rounded-xl bg-gradient-to-br from-[#4285F4]/16 via-zinc-900/75 to-white/5 border border-[#4285F4]/35 p-2.5 space-y-1.5 hover:border-[#4285F4]/60 transition-colors"
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1 text-[8.5px] font-bold uppercase tracking-wider text-sky-300">
                          <BookOpen className="w-2.5 h-2.5 text-[#4285F4]" />
                          <span>Quick Facts</span>
                        </div>
                        <div className="text-xs font-bold text-white leading-tight mt-0.5">
                          {activeSearchData.knowledgeCard.title}
                        </div>
                        <div className="text-[9px] text-zinc-400 truncate">
                          {activeSearchData.knowledgeCard.description}
                        </div>
                      </div>
                      {activeSearchData.knowledgeCard.thumbnail && (
                        <img
                          src={activeSearchData.knowledgeCard.thumbnail}
                          alt={activeSearchData.knowledgeCard.title}
                          className="w-11 h-11 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                      )}
                    </div>
                    <p className="text-[10px] text-zinc-200 leading-relaxed line-clamp-4">
                      {activeSearchData.knowledgeCard.extract}
                    </p>
                  </button>
                )}

                {/* Playable Videos Shelf inside All Results */}
                {currentEntry.mode === 'all' && activeSearchData.videos.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                        <Video className="w-2.5 h-2.5 text-red-400" />
                        <span>Videos</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void runGoogleSearch(currentEntry.query, 'videos', false)}
                        className="text-[9px] text-sky-400 hover:underline font-medium"
                      >
                        See all videos
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {activeSearchData.videos.slice(0, 4).map((vid) => (
                        <button
                          key={vid.videoId || vid.uri}
                          type="button"
                          onClick={() =>
                            vid.videoId
                              ? openVideoPlayer(
                                  vid.videoId,
                                  vid.title,
                                  vid.channel,
                                  currentEntry.query,
                                  true
                                )
                              : void openWebUrl(vid.uri)
                          }
                          className="rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 overflow-hidden text-left transition-colors group"
                        >
                          <div className="relative w-full aspect-video bg-zinc-900 overflow-hidden">
                            {vid.thumbnail && (
                              <img
                                src={vid.thumbnail}
                                alt={vid.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                            <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <span className="w-6 h-6 rounded-full bg-red-600/95 flex items-center justify-center shadow">
                                <Play className="w-3 h-3 text-white fill-white ml-0.5" />
                              </span>
                            </span>
                          </div>
                          <div className="p-1.5">
                            <div className="text-[9.5px] font-semibold text-white group-hover:text-sky-300 leading-tight line-clamp-2">
                              {vid.title}
                            </div>
                            <div className="text-[8px] text-zinc-400 truncate mt-0.5">
                              {vid.channel || 'YouTube'}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Live Search Results (Web / News / Playable YouTube Videos) */}
                {activeSearchData.sources.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="text-[9px] uppercase tracking-wider text-zinc-400">
                      {currentEntry.mode === 'videos'
                        ? `Playable Videos (${activeSearchData.sources.length})`
                        : currentEntry.mode === 'news'
                        ? `Google News (${activeSearchData.sources.length})`
                        : `Web Results (${activeSearchData.sources.length})`}
                    </div>

                    {activeSearchData.sources.map((src) =>
                      src.videoId ? (
                        <button
                          key={src.videoId}
                          type="button"
                          onClick={() =>
                            openVideoPlayer(
                              src.videoId!,
                              src.title,
                              src.channel,
                              currentEntry.query,
                              true
                            )
                          }
                          className="w-full rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 overflow-hidden text-left flex gap-2 p-1.5 transition-colors group"
                        >
                          <div className="relative w-24 h-14 rounded-lg overflow-hidden bg-zinc-900 shrink-0">
                            {src.thumbnail && (
                              <img
                                src={src.thumbnail}
                                alt={src.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                            <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <span className="w-6 h-6 rounded-full bg-red-600/95 flex items-center justify-center shadow">
                                <Play className="w-3 h-3 text-white fill-white ml-0.5" />
                              </span>
                            </span>
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                            <div className="text-[10.5px] font-semibold text-white group-hover:text-sky-300 leading-snug line-clamp-2">
                              {src.title}
                            </div>
                            <div className="text-[8.5px] text-zinc-400 truncate">
                              {src.snippet}
                            </div>
                          </div>
                        </button>
                      ) : (
                        <button
                          key={src.uri}
                          type="button"
                          onClick={() => void openWebUrl(src.uri, undefined, true, src.title)}
                          className="w-full rounded-xl bg-white/6 hover:bg-white/11 border border-white/10 p-2.5 text-left space-y-1 transition-colors group"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[8.5px] text-zinc-400 truncate flex items-center gap-1">
                              <Globe className="w-2.5 h-2.5 text-zinc-400 shrink-0" />
                              <span>{src.domain}</span>
                            </span>
                            <ExternalLink className="w-2.5 h-2.5 text-zinc-500 group-hover:text-sky-400 shrink-0" />
                          </div>
                          <div className="text-[11px] font-semibold text-[#8ab4f8] group-hover:underline leading-snug line-clamp-2">
                            {src.title}
                          </div>
                          <p className="text-[9.5px] text-zinc-300 leading-snug line-clamp-2">
                            {src.snippet}
                          </p>
                        </button>
                      )
                    )}
                  </div>
                ) : (
                  <div className="text-[10px] text-zinc-400 text-center py-4">
                    No results found for “{currentEntry.query}”. Try another keyword.
                  </div>
                )}

                {/* Related Google Queries */}
                {activeSearchData.searchQueries.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="text-[9px] uppercase tracking-wider text-zinc-400">
                      Related Searches
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {activeSearchData.searchQueries.map((rq) => (
                        <button
                          key={rq}
                          type="button"
                          onClick={() => void runGoogleSearch(rq, currentEntry.mode)}
                          className="px-2 py-0.5 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 text-[9px] text-zinc-200"
                        >
                          {rq}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        /* ---------- REAL WEBPAGE VIEWER (READER + LIVE IFRAME) ---------- */
        <div className="flex-1 min-h-0 flex flex-col">
          {currentEntry.viewMode === 'frame' ? (
            <div className="flex-1 min-h-0 rounded-xl overflow-hidden bg-white border border-white/15 relative">
              <iframe
                key={`${currentEntry.url}_${frameReloadKey}`}
                src={currentEntry.url}
                title={currentEntry.label}
                className="w-full h-full border-0 bg-white"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
              />
              {activeReaderData && !activeReaderData.iframeAllowed && (
                <div className="absolute bottom-2 left-2 right-2 rounded-lg bg-zinc-950/92 border border-amber-400/50 p-2 flex items-center justify-between gap-2 text-[9px] text-amber-200">
                  <span>This site blocks embedded frames.</span>
                  <button
                    type="button"
                    onClick={() => void openWebUrl(currentEntry.url, 'reader', false)}
                    className="px-2 py-0.5 rounded bg-amber-400 text-zinc-950 font-bold shrink-0"
                  >
                    Open Reader
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto rounded-xl bg-zinc-950/85 border border-white/12 p-2.5 space-y-2">
              {loading && !activeReaderData && (
                <div className="py-8 text-center space-y-1.5">
                  <RefreshCw className="w-4 h-4 text-sky-400 animate-spin mx-auto" />
                  <div className="text-[10px] text-zinc-300">
                    Loading {getDomainLabel(currentEntry.url)}...
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 p-2 text-[10px] text-rose-200 space-y-1.5">
                  <div>{errorMsg}</div>
                  <button
                    type="button"
                    onClick={() => replaceCurrentEntry({ ...currentEntry, viewMode: 'frame' })}
                    className="px-2 py-0.5 rounded bg-white/15 text-white text-[9px] font-semibold"
                  >
                    Try Live Frame Instead
                  </button>
                </div>
              )}

              {activeReaderData && (
                <>
                  <div className="border-b border-white/10 pb-2 space-y-0.5">
                    <div className="text-[8.5px] text-emerald-400 font-mono-tabular truncate">
                      {activeReaderData.domain}
                    </div>
                    <h2 className="text-xs font-bold text-white leading-snug">
                      {activeReaderData.title}
                    </h2>
                    {activeReaderData.description && (
                      <p className="text-[9.5px] text-zinc-400 leading-snug">
                        {activeReaderData.description}
                      </p>
                    )}
                  </div>

                  {activeReaderData.blocks.length > 0 ? (
                    <div className="space-y-2">
                      {activeReaderData.blocks.map((b, idx) =>
                        b.kind === 'h' ? (
                          <h3 key={idx} className="text-[11px] font-bold text-sky-200 pt-1">
                            {b.text}
                          </h3>
                        ) : (
                          <p key={idx} className="text-[10px] text-zinc-200 leading-relaxed">
                            {b.text}
                          </p>
                        )
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg bg-white/6 p-2.5 text-[10px] text-zinc-300 space-y-1.5">
                      <div>This page uses dynamic client rendering.</div>
                      <button
                        type="button"
                        onClick={() => replaceCurrentEntry({ ...currentEntry, viewMode: 'frame' })}
                        className="px-2.5 py-1 rounded-md bg-sky-500 text-zinc-950 font-bold text-[9.5px]"
                      >
                        Switch to Live Frame
                      </button>
                    </div>
                  )}

                  {activeReaderData.links.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <div className="text-[8.5px] uppercase tracking-wider text-zinc-400">
                        Links on Page
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {activeReaderData.links.map((lk) => (
                          <button
                            key={lk.href}
                            type="button"
                            onClick={() => void openWebUrl(lk.href)}
                            className="px-2 py-0.5 rounded-md bg-white/8 hover:bg-sky-500/25 border border-white/10 text-[9px] text-sky-300 truncate max-w-full"
                          >
                            {lk.text}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
