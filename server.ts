import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { MultiplayerCoordinator } from './server/multiplayerServer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const status = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
  return (
    status === 429 ||
    status === 503 ||
    /429|RESOURCE_EXHAUSTED|quota|rate[- ]?limit|too many requests/i.test(raw)
  );
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithFreeTierFallback<T>(
  run: (model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite') => Promise<T>
): Promise<T> {
  const attempts: { model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'; waitMs: number }[] = [
    { model: 'gemini-4-hydrogen', waitMs: 0 },
    { model: 'gemini-3.1-flash-lite', waitMs: 350 },
    { model: 'gemini-3.1-flash-lite', waitMs: 900 },
  ];

  let lastErr: unknown;
  for (const step of attempts) {
    if (step.waitMs > 0) await delay(step.waitMs);
    try {
      return await run(step.model);
    } catch (err) {
      lastErr = err;
      if (!isQuotaOrRateLimitError(err)) {
        throw err;
      }
    }
  }
  throw lastErr;
}

interface SearchSourceItem {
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

interface CachedSearchEntry {
  expiresAt: number;
  payload: {
    knowledgeCard: KnowledgeCard | null;
    sources: SearchSourceItem[];
    videos: SearchSourceItem[];
    searchQueries: string[];
  };
}

const searchResponseCache = new Map<string, CachedSearchEntry>();

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const WIKI_UA = 'SolanaBayMobileBrowser/1.0 (https://en.wikipedia.org/wiki/Main_Page)';

function decodeHtmlEntitiesQuick(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function safeDomain(uri: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./, '');
  } catch {
    return uri;
  }
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 5000,
  userAgent = CHROME_UA
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGoogleSuggestions(query: string): Promise<string[]> {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=us&q=${encodeURIComponent(query)}`;
    const resp = await fetchWithTimeout(url, 3000);
    if (!resp.ok) return [];
    const data = (await resp.json()) as unknown;
    if (Array.isArray(data) && Array.isArray(data[1])) {
      return data[1]
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .filter((s) => s.toLowerCase() !== query.toLowerCase())
        .slice(0, 6);
    }
    return [];
  } catch {
    return [];
  }
}

async function fetchBingWebRss(query: string, limit = 8): Promise<SearchSourceItem[]> {
  try {
    const rssUrl = `https://www.bing.com/search?q=${encodeURIComponent(query)}&format=rss&setlang=en-US`;
    const resp = await fetchWithTimeout(rssUrl, 4500, CHROME_UA);
    if (!resp.ok) return [];
    const xml = await resp.text();
    const items: SearchSourceItem[] = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/gi;
    let m: RegExpExecArray | null;
    while ((m = itemRe.exec(xml)) !== null && items.length < limit) {
      const block = m[1];
      const titleM = block.match(/<title>([\s\S]*?)<\/title>/i);
      const linkM = block.match(/<link>([\s\S]*?)<\/link>/i);
      const descM = block.match(/<description>([\s\S]*?)<\/description>/i);
      const title = decodeHtmlEntitiesQuick(titleM?.[1] || '');
      const uri = decodeHtmlEntitiesQuick(linkM?.[1] || '');
      const snippet = decodeHtmlEntitiesQuick(descM?.[1] || '');
      if (!title || !uri || !/^https?:\/\//i.test(uri)) continue;
      const domain = safeDomain(uri);
      items.push({
        title,
        uri,
        domain,
        snippet: snippet || `Web result from ${domain}.`,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchGoogleNewsRss(query: string, limit = 8): Promise<SearchSourceItem[]> {
  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
    const resp = await fetchWithTimeout(rssUrl, 4500, CHROME_UA);
    if (!resp.ok) return [];
    const xml = await resp.text();
    const items: SearchSourceItem[] = [];
    const itemRe = /<item>([\s\S]*?)<\/item>/gi;
    let m: RegExpExecArray | null;
    while ((m = itemRe.exec(xml)) !== null && items.length < limit) {
      const block = m[1];
      const titleM = block.match(/<title>([\s\S]*?)<\/title>/i);
      const linkM = block.match(/<link>([\s\S]*?)<\/link>/i);
      const pubM = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
      const sourceM = block.match(/<source[^>]*url=["']([^"']+)["'][^>]*>([\s\S]*?)<\/source>/i);
      const title = decodeHtmlEntitiesQuick(titleM?.[1] || '');
      const uri = decodeHtmlEntitiesQuick(linkM?.[1] || '');
      if (!title || !uri || !/^https?:\/\//i.test(uri)) continue;
      const publisher = sourceM ? decodeHtmlEntitiesQuick(sourceM[2]) : 'Google News';
      const pubDate = pubM
        ? decodeHtmlEntitiesQuick(pubM[1]).replace(/\s+\+\d{4}$|GMT$/i, '').trim()
        : '';
      const domain = sourceM?.[1] ? safeDomain(sourceM[1]) : 'news.google.com';
      items.push({
        title,
        uri,
        domain,
        snippet: [publisher, pubDate].filter(Boolean).join(' · ') || `Google News report for "${query}".`,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchWikipediaAndKnowledge(
  query: string,
  limit = 4
): Promise<{ card: KnowledgeCard | null; sources: SearchSourceItem[] }> {
  try {
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&utf8=1&srlimit=${limit}`;
    const resp = await fetchWithTimeout(wikiUrl, 4000, WIKI_UA);
    if (!resp.ok) return { card: null, sources: [] };
    const json = (await resp.json()) as {
      query?: { search?: { title?: string; snippet?: string }[] };
    };
    const rows = (json.query?.search ?? []).filter((r): r is { title: string; snippet?: string } =>
      Boolean(r.title)
    );

    const sources: SearchSourceItem[] = rows.map((r) => {
      const slug = encodeURIComponent(r.title.replace(/ /g, '_'));
      return {
        title: `${r.title} - Wikipedia`,
        uri: `https://en.m.wikipedia.org/wiki/${slug}`,
        domain: 'en.m.wikipedia.org',
        snippet: decodeHtmlEntitiesQuick(r.snippet || `Wikipedia encyclopedia article on ${r.title}.`),
      };
    });

    let card: KnowledgeCard | null = null;
    if (rows[0]?.title) {
      try {
        const slug = encodeURIComponent(rows[0].title.replace(/ /g, '_'));
        const sumResp = await fetchWithTimeout(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
          3000,
          WIKI_UA
        );
        if (sumResp.ok) {
          const s = (await sumResp.json()) as {
            title?: string;
            description?: string;
            extract?: string;
            thumbnail?: { source?: string };
          };
          if (s.extract && s.extract.length > 35) {
            card = {
              title: s.title || rows[0].title,
              description: s.description || 'Wikipedia',
              extract: s.extract.slice(0, 340),
              thumbnail: s.thumbnail?.source,
              url: `https://en.m.wikipedia.org/wiki/${slug}`,
            };
          }
        }
      } catch {
        // optional knowledge card
      }
    }

    return { card, sources };
  } catch {
    return { card: null, sources: [] };
  }
}

async function isYouTubeEmbeddable(videoId: string): Promise<boolean> {
  try {
    const resp = await fetchWithTimeout(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`,
      1800,
      CHROME_UA
    );
    return resp.ok;
  } catch {
    return true;
  }
}

async function fetchYouTubeVideos(query: string, limit = 8): Promise<SearchSourceItem[]> {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const resp = await fetchWithTimeout(url, 5000, CHROME_UA);
    if (!resp.ok) return [];
    const html = await resp.text();
    const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    const candidates: SearchSourceItem[] = [];
    const seen = new Set<string>();
    const targetCandidates = limit + 5;

    if (match?.[1]) {
      try {
        const parsed = JSON.parse(match[1]) as Record<string, unknown>;
        const walk = (node: unknown) => {
          if (!node || typeof node !== 'object' || candidates.length >= targetCandidates) return;
          if (Array.isArray(node)) {
            for (const el of node) walk(el);
            return;
          }
          const obj = node as Record<string, unknown>;
          const vr = obj.videoRenderer as Record<string, unknown> | undefined;
          if (vr && typeof vr.videoId === 'string' && !seen.has(vr.videoId)) {
            const vid = vr.videoId;
            seen.add(vid);
            const titleObj = vr.title as { runs?: { text?: string }[]; simpleText?: string } | undefined;
            const title =
              titleObj?.runs?.map((r) => r.text || '').join('') ||
              titleObj?.simpleText ||
              'YouTube Video';
            const ownerObj = vr.ownerText as { runs?: { text?: string }[] } | undefined;
            const channel = ownerObj?.runs?.[0]?.text || 'YouTube';
            const lenObj = vr.lengthText as { simpleText?: string } | undefined;
            const viewObj = vr.shortViewCountText as { simpleText?: string } | undefined;
            const snippet = [channel, viewObj?.simpleText, lenObj?.simpleText]
              .filter(Boolean)
              .join(' · ');
            candidates.push({
              title,
              uri: `https://www.youtube.com/watch?v=${vid}`,
              domain: 'youtube.com',
              snippet: snippet || 'Watch on YouTube',
              thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
              videoId: vid,
              channel,
            });
            return;
          }
          for (const val of Object.values(obj)) walk(val);
        };
        walk(parsed);
      } catch {
        // fall through to regex extractor
      }
    }

    if (candidates.length === 0) {
      const idMatches = html.matchAll(/"videoId":"([A-Za-z0-9_-]{11})"/g);
      for (const m of idMatches) {
        const vid = m[1];
        if (seen.has(vid)) continue;
        seen.add(vid);
        candidates.push({
          title: `${query} — YouTube Video`,
          uri: `https://www.youtube.com/watch?v=${vid}`,
          domain: 'youtube.com',
          snippet: 'Watch live YouTube video',
          thumbnail: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          videoId: vid,
          channel: 'YouTube',
        });
        if (candidates.length >= targetCandidates) break;
      }
    }

    // Verify embeddability in parallel so videos actually play inside the browser player
    const checks = await Promise.all(
      candidates.map(async (item) => ({
        item,
        ok: item.videoId ? await isYouTubeEmbeddable(item.videoId) : false,
      }))
    );
    const verified = checks.filter((c) => c.ok).map((c) => c.item);
    return (verified.length > 0 ? verified : candidates).slice(0, limit);
  } catch {
    return [];
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const multiplayer = new MultiplayerCoordinator(server);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: multiplayer.getPublicRooms() });
  });

  // Multi-turn AI chatbot endpoint for iPhone 18 Pro Max Messages app
  app.post('/api/chat', async (req, res) => {
    try {
      const { systemInstruction, history, message, gameContext } = req.body as {
        systemInstruction?: string;
        history?: { role: 'user' | 'model'; text: string }[];
        message?: string;
        gameContext?: string;
      };

      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const ai = createGenAIClient();

      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (m): m is { role: 'user' | 'model'; text: string } =>
                Boolean(m) &&
                (m.role === 'user' || m.role === 'model') &&
                typeof m.text === 'string' &&
                m.text.trim().length > 0
            )
            .slice(-16)
        : [];

      const contents = [
        ...safeHistory.map((m) => ({
          role: m.role,
          parts: [{ text: m.text }],
        })),
        {
          role: 'user' as const,
          parts: [{ text: message.trim() }],
        },
      ];

      const fullInstruction = [
        systemInstruction ||
          'You are a helpful contact inside the open-world coastal city of Solana Bay. Reply naturally like an iMessage text in 1-3 concise sentences.',
        gameContext ? `Live Solana Bay telemetry: ${gameContext}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithFreeTierFallback((model) =>
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: fullInstruction,
            ...(model === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        })
      );

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Empty response from Gemini model.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      if (isQuotaOrRateLimitError(err)) {
        res.status(429).json({
          error:
            'Gemini API rate limit or quota reached. Please wait a moment or select a billing-enabled API key in Settings > Secrets.',
        });
        return;
      }
      const msg = err instanceof Error ? err.message : 'Failed to generate chat response.';
      console.error('[/api/chat] Error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  // 100% Free Live Google Autocomplete Suggestions endpoint (zero API key / zero quota)
  app.get('/api/suggest', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    if (!q) {
      res.json({ suggestions: [] });
      return;
    }
    const suggestions = await fetchGoogleSuggestions(q);
    res.json({ suggestions });
  });

  // 100% Free Live Multi-Source Web Search Engine (zero API key, zero quota limits!)
  // Uses live Bing Web RSS + Google News RSS + Wikipedia Knowledge Card + live YouTube Search + Google Suggest
  app.post('/api/search', async (req, res) => {
    try {
      const { query, mode } = req.body as { query?: string; mode?: 'all' | 'news' | 'videos' };
      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }

      const safeMode: 'all' | 'news' | 'videos' =
        mode === 'news' || mode === 'videos' ? mode : 'all';
      const cleanQuery = query.trim().slice(0, 300);
      const cacheKey = `${safeMode}::${cleanQuery.toLowerCase()}`;

      const cached = searchResponseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json(cached.payload);
        return;
      }

      const suggestionsPromise = fetchGoogleSuggestions(cleanQuery);

      let knowledgeCard: KnowledgeCard | null = null;
      let orderedSources: SearchSourceItem[] = [];
      let videos: SearchSourceItem[] = [];

      if (safeMode === 'videos') {
        const ytResults = await fetchYouTubeVideos(cleanQuery, 10);
        orderedSources = ytResults;
        videos = ytResults;
      } else if (safeMode === 'news') {
        const [newsResults, bingResults] = await Promise.all([
          fetchGoogleNewsRss(cleanQuery, 10),
          fetchBingWebRss(`${cleanQuery} news`, 4),
        ]);
        orderedSources = [...newsResults, ...bingResults];
      } else {
        const [wikiData, bingResults, newsResults, ytShelf] = await Promise.all([
          fetchWikipediaAndKnowledge(cleanQuery, 3),
          fetchBingWebRss(cleanQuery, 8),
          fetchGoogleNewsRss(cleanQuery, 4),
          fetchYouTubeVideos(cleanQuery, 4),
        ]);
        knowledgeCard = wikiData.card;
        videos = ytShelf;
        orderedSources = [...bingResults, ...wikiData.sources, ...newsResults];
      }

      const searchQueries = await suggestionsPromise;

      const seen = new Set<string>();
      const sources: SearchSourceItem[] = [];
      for (const item of orderedSources) {
        if (seen.has(item.uri)) continue;
        seen.add(item.uri);
        sources.push(item);
        if (sources.length >= 12) break;
      }

      const payload = {
        knowledgeCard,
        sources,
        videos,
        searchQueries,
      };
      searchResponseCache.set(cacheKey, { expiresAt: Date.now() + 8 * 60_000, payload });
      res.json(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete web search.';
      console.error('[/api/search] Error:', msg);
      res.status(500).json({ error: msg });
    }
  });

  // Safe Public Web Reader endpoint so ANY website (even those blocking iframes) renders cleanly inside the iPhone Duo Browser
  const isBlockedHost = (hostname: string): boolean => {
    const h = hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '0.0.0.0' ||
      h === '::1' ||
      h === '[::1]' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      h.endsWith('.localhost')
    ) {
      return true;
    }
    // Block IPv4 private / link-local / loopback ranges
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (
        a === 127 ||
        a === 10 ||
        a === 0 ||
        (a === 169 && b === 254) ||
        (a === 192 && b === 168) ||
        (a === 172 && b >= 16 && b <= 31)
      ) {
        return true;
      }
    }
    return false;
  };

  const decodeEntities = (str: string): string =>
    str
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
      .replace(/\s+/g, ' ')
      .trim();

  app.post('/api/browse', async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url || typeof url !== 'string' || !url.trim()) {
        res.status(400).json({ error: 'Valid URL is required.' });
        return;
      }

      let normalized = url.trim();
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = `https://${normalized}`;
      }

      let parsed: URL;
      try {
        parsed = new URL(normalized);
      } catch {
        res.status(400).json({ error: 'Invalid URL format.' });
        return;
      }

      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        res.status(400).json({ error: 'Only HTTP and HTTPS websites are supported.' });
        return;
      }
      if (isBlockedHost(parsed.hostname)) {
        res.status(403).json({ error: 'Private or local network addresses are not permitted.' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7500);
      let upstream: Response;
      try {
        upstream = await fetch(parsed.toString(), {
          redirect: 'follow',
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
            Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
        });
      } finally {
        clearTimeout(timer);
      }

      const finalUrl = upstream.url || parsed.toString();
      const finalParsed = new URL(finalUrl);
      if (isBlockedHost(finalParsed.hostname)) {
        res.status(403).json({ error: 'Redirect to private address blocked.' });
        return;
      }

      const xfo = (upstream.headers.get('x-frame-options') || '').toLowerCase();
      const csp = (upstream.headers.get('content-security-policy') || '').toLowerCase();
      const cspBlocksFrame =
        csp.includes('frame-ancestors') &&
        !csp.includes('frame-ancestors *') &&
        !csp.includes('frame-ancestors https:');
      const iframeAllowed = !xfo.includes('deny') && !xfo.includes('sameorigin') && !cspBlocksFrame;

      const rawHtml = (await upstream.text()).slice(0, 520_000);
      const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = decodeEntities(titleMatch?.[1] || finalParsed.hostname);

      const descMatch =
        rawHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
        rawHtml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
      const description = descMatch ? decodeEntities(descMatch[1]) : '';

      // Strip scripts, styles, nav, svg, noscript before extracting readable paragraphs & headings
      const cleaned = rawHtml
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

      const blocks: { kind: 'h' | 'p'; text: string }[] = [];
      const blockRegex = /<(h1|h2|h3|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
      let match: RegExpExecArray | null;
      const seenText = new Set<string>();
      while ((match = blockRegex.exec(cleaned)) !== null && blocks.length < 36) {
        const tag = match[1].toLowerCase();
        const plain = decodeEntities(match[2].replace(/<[^>]+>/g, ' '));
        if (plain.length < (tag.startsWith('h') ? 4 : 28) || seenText.has(plain)) continue;
        seenText.add(plain);
        blocks.push({ kind: tag.startsWith('h') ? 'h' : 'p', text: plain.slice(0, 420) });
      }

      // Extract clean navigable links
      const links: { text: string; href: string }[] = [];
      const linkRegex = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      const seenHref = new Set<string>();
      while ((match = linkRegex.exec(cleaned)) !== null && links.length < 16) {
        const rawHref = match[1].trim();
        const label = decodeEntities(match[2].replace(/<[^>]+>/g, ' '));
        if (label.length < 4 || label.length > 72) continue;
        try {
          const resolved = new URL(rawHref, finalUrl);
          if (
            (resolved.protocol === 'https:' || resolved.protocol === 'http:') &&
            !isBlockedHost(resolved.hostname) &&
            !seenHref.has(resolved.toString())
          ) {
            seenHref.add(resolved.toString());
            links.push({ text: label, href: resolved.toString() });
          }
        } catch {
          // skip invalid link
        }
      }

      res.json({
        title,
        description,
        finalUrl,
        domain: finalParsed.hostname.replace(/^www\./, ''),
        iframeAllowed,
        status: upstream.status,
        blocks,
        links,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load website.';
      res.status(502).json({ error: msg });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Solana Bay server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
