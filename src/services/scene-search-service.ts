import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { Campus360Location } from '@/types';

const CLEARPANO_API_BASE = 'https://g81t6a1x74.execute-api.eu-west-2.amazonaws.com/prod';
const CACHE_PREFIX = 'cc_clearpano_tour_v1_';
const RECENT_SEARCHES_KEY = 'cc_360_recent_scenes_v1';

export interface ClearPanoHotspot {
  id?: string;
  type: 'navigation' | 'info' | string;
  style?: string;
  title?: string;
  description?: string;
  targetSceneId?: string;
  position: {
    yaw: number;
    pitch: number;
  };
}

export interface ClearPanoTextOverlay {
  text: string;
  fontSize?: number;
  fontName?: string;
  isBold?: boolean;
  isItalic?: boolean;
  isUnderline?: boolean;
  position: {
    yaw: number;
    pitch: number;
  };
}

export interface ClearPanoScene {
  id: string;
  name: string;
  floorId?: string | null;
  isFloorPlan?: boolean;
  webpUrl?: string;
  imageUrl?: string;
  editedImageUrl?: string;
  thumbnailWebpUrl?: string;
  thumbnailUrl?: string;
  initialViewDirection?: {
    yaw?: number;
    pitch?: number;
  };
  hotspots?: ClearPanoHotspot[];
  textOverlays?: ClearPanoTextOverlay[];
  exposure?: number;
  contrast?: number;
  highlights?: number;
  shadows?: number;
  temperature?: number;
  tint?: number;
  vibrance?: number;
  saturation?: number;
  sharpness?: number;
  colorEnhancementLevel?: number;
}

export interface ClearPanoTourData {
  id?: string;
  name: string;
  description?: string;
  startingPanoramaId?: string;
  defaultFov?: number;
  walkthroughMode?: boolean;
  floors?: { id: string; name: string; shortName: string; order: number }[];
  scenes: ClearPanoScene[];
}

export interface SearchableScene {
  key: string;
  source: 'clearpano' | 'location';
  tourToken: string;
  sceneId: string;
  sceneName: string;
  displayTitle: string;
  subtitle: string;
  category: string;
  roomCodes: string[];
  infoHighlights: string[];
  keywords: string[];
  thumbnailUrl: string;
  panoramaUrl?: string;
  embedUrl: string;
  location?: Campus360Location;
  orderIndex: number;
}

export interface SceneSearchResult {
  item: SearchableScene;
  score: number;
  matchReason: string;
}

/**
 * Built-in snapshot of the primary JSPM ClearPano tour (`I4EFHxcx`) so search
 * and autocomplete work instantaneously even before the live API finishes or offline.
 */
export const FALLBACK_CLEARPANO_I4EFHXCX: ClearPanoTourData = {
  id: 'I4EFHxcx',
  name: 'JSPM 360',
  description: 'JSPM Tathawade Campus Interactive 360° Tour',
  startingPanoramaId: 'E3ABF649-F959-4F2B-8BA6-53D8E7A7A29F',
  scenes: [
    {
      id: 'E3ABF649-F959-4F2B-8BA6-53D8E7A7A29F',
      name: 'Scene 1',
      thumbnailWebpUrl:
        'https://tours.clearpano.com/users/9682d2c4-a021-70b4-ba11-d012d47a3eb3/panoramas/E3ABF649-F959-4F2B-8BA6-53D8E7A7A29F/thumbnail_600.webp',
      webpUrl:
        'https://tours.clearpano.com/users/9682d2c4-a021-70b4-ba11-d012d47a3eb3/panoramas/E3ABF649-F959-4F2B-8BA6-53D8E7A7A29F/pano.webp',
      hotspots: [
        {
          type: 'navigation',
          title: 'Scene 2',
          description: 'Go to Scene 2',
          targetSceneId: 'FC3EAB72-469C-4A1C-820B-17496EBF40EF',
          position: { yaw: 0, pitch: -8 },
        },
      ],
    },
    {
      id: 'FC3EAB72-469C-4A1C-820B-17496EBF40EF',
      name: 'Scene 2',
      hotspots: [
        {
          type: 'navigation',
          title: 'Scene 1',
          description: 'Go to Scene 1',
          targetSceneId: 'E3ABF649-F959-4F2B-8BA6-53D8E7A7A29F',
          position: { yaw: 180, pitch: -8 },
        },
        {
          type: 'navigation',
          title: 'Scene 3',
          description: 'Go to Scene 3',
          targetSceneId: 'E78979E7-0AAF-4294-81D5-EA00F90B371B',
          position: { yaw: 0, pitch: -8 },
        },
      ],
    },
    {
      id: 'E78979E7-0AAF-4294-81D5-EA00F90B371B',
      name: 'Scene 3',
      hotspots: [
        {
          type: 'navigation',
          title: 'Scene 4',
          description: 'Go to Scene 4',
          targetSceneId: '6EFFE418-0397-4C11-87D8-03AFB28E3746',
          position: { yaw: 0, pitch: -8 },
        },
        {
          type: 'navigation',
          title: 'Scene 2',
          description: 'Go to Scene 2',
          targetSceneId: 'FC3EAB72-469C-4A1C-820B-17496EBF40EF',
          position: { yaw: 180, pitch: -8 },
        },
      ],
    },
    {
      id: '6EFFE418-0397-4C11-87D8-03AFB28E3746',
      name: 'Scene 4',
      hotspots: [
        {
          type: 'navigation',
          title: 'Scene 5',
          description: 'Go to Scene 5',
          targetSceneId: 'F9E0CBF9-1ACB-4EBF-B31A-C6D89BD4D377',
          position: { yaw: 0, pitch: -8 },
        },
        {
          type: 'navigation',
          title: 'Scene 3',
          description: 'Go to Scene 3',
          targetSceneId: 'E78979E7-0AAF-4294-81D5-EA00F90B371B',
          position: { yaw: 180, pitch: -8 },
        },
        {
          type: 'info',
          title: 'A1-112',
          description: 'Project lab',
          position: { yaw: -35, pitch: 2 },
        },
        {
          type: 'info',
          title: 'A1-110',
          description:
            'Dr. Saurabh Tayde Dean (Students Progressions and Industry Relations), Mr. Sanjog Bhusari Asst. TPO & Alumni Coordinator, Ms. Dhanashri Patil Asst. TPO, Ms. Samruddhi Kulkarni Training Coordinator, Mr. Nestor Philips Core Team Member and FPC E&TC, Ms. Trushna Patil Asst.TPO, Ms. Swati Shendage TPO Executive',
          position: { yaw: 35, pitch: 2 },
        },
      ],
    },
    {
      id: 'F9E0CBF9-1ACB-4EBF-B31A-C6D89BD4D377',
      name: 'Scene 5',
      hotspots: [
        {
          type: 'navigation',
          title: 'Scene 6',
          description: 'Go to Scene 6',
          targetSceneId: '8092EDB3-3321-48FF-8E77-C0F658044E1F',
          position: { yaw: 0, pitch: -8 },
        },
        {
          type: 'navigation',
          title: 'Scene 4',
          description: 'Go to Scene 4',
          targetSceneId: '6EFFE418-0397-4C11-87D8-03AFB28E3746',
          position: { yaw: 180, pitch: -8 },
        },
        {
          type: 'info',
          title: 'A-113',
          description: 'Cyber security lab',
          position: { yaw: -35, pitch: 2 },
        },
      ],
    },
    {
      id: '8092EDB3-3321-48FF-8E77-C0F658044E1F',
      name: 'Scene 6',
      hotspots: [
        {
          type: 'navigation',
          title: 'Scene 5',
          description: 'Go to Scene 5',
          targetSceneId: 'F9E0CBF9-1ACB-4EBF-B31A-C6D89BD4D377',
          position: { yaw: 180, pitch: -8 },
        },
        {
          type: 'navigation',
          title: 'Scene 7',
          description: 'Go to Scene 7',
          targetSceneId: 'F601D087-CD4B-44E3-9F72-37A83BA55FDB',
          position: { yaw: 0, pitch: -8 },
        },
        {
          type: 'info',
          title: 'A1-109',
          description:
            'Dr. Saurabh Tayde Dean (Students Progression and Industry Relations), Mr. Sanjog Bhusari Asst. TPO & Alumni Coordinator, Ms. Dhanashri Patil Asst. TPO, Ms. Samruddhi Kulkarni Training Coordinator, Mr. Nestor Philips Core Team Member and FPC E&TC, Ms. Trushna Patil Asst.TPO, Ms. Swati Shendage TPO Executive',
          position: { yaw: 35, pitch: 2 },
        },
        {
          type: 'info',
          title: 'A-114',
          description: 'Artificial intelligence lab',
          position: { yaw: -35, pitch: 2 },
        },
      ],
    },
    {
      id: 'F601D087-CD4B-44E3-9F72-37A83BA55FDB',
      name: 'Scene 7',
      hotspots: [
        {
          type: 'navigation',
          title: 'Scene 6',
          description: 'Go to Scene 6',
          targetSceneId: '8092EDB3-3321-48FF-8E77-C0F658044E1F',
          position: { yaw: 180, pitch: -8 },
        },
        {
          type: 'info',
          title: 'A1-1st floor',
          description: 'Self learning lab',
          position: { yaw: -30, pitch: 2 },
        },
        {
          type: 'info',
          title: 'A1-building',
          description: 'Student progression and industry relations cell',
          position: { yaw: 30, pitch: 2 },
        },
      ],
    },
  ],
};

const memoryTourCache: Record<string, ClearPanoTourData> = {};

export function extractClearPanoToken(url?: string): string | null {
  if (!url) return null;
  const match = url.match(/clearpano\.com\/([A-Za-z0-9_-]+)/i);
  return match ? match[1] : null;
}

export async function getCachedClearPanoTour(token: string): Promise<ClearPanoTourData | null> {
  if (memoryTourCache[token]) return memoryTourCache[token];
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      raw = window.localStorage.getItem(`${CACHE_PREFIX}${token}`);
    } else {
      raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${token}`);
    }
    if (raw) {
      const parsed = JSON.parse(raw) as ClearPanoTourData;
      if (parsed?.scenes?.length) {
        memoryTourCache[token] = parsed;
        return parsed;
      }
    }
  } catch {}
  return token === 'I4EFHxcx' ? FALLBACK_CLEARPANO_I4EFHXCX : null;
}

export async function fetchClearPanoTour(token: string): Promise<ClearPanoTourData | null> {
  try {
    const res = await fetch(`${CLEARPANO_API_BASE}/public/tours/${encodeURIComponent(token)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.tour?.scenes?.length) {
      const tour: ClearPanoTourData = {
        ...data.tour,
        id: data.tour.id || token,
      };
      memoryTourCache[token] = tour;
      const serialized = JSON.stringify(tour);
      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(`${CACHE_PREFIX}${token}`, serialized);
        } else {
          await AsyncStorage.setItem(`${CACHE_PREFIX}${token}`, serialized);
        }
      } catch {}
      return tour;
    }
  } catch {
    // Fall back gracefully to cached or built-in tour snapshot
  }
  return getCachedClearPanoTour(token);
}

/** Normalize text for punctuation-insensitive matching (e.g. "A-113" -> "a113"). */
function normalizeCompact(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeWords(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Lightweight bounded Levenshtein distance for typo-tolerant search suggestions. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 3) return 4;

  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function summarizeSceneMetadata(
  scene: ClearPanoScene,
  index: number,
  tourName: string,
  tourToken: string
): SearchableScene {
  const infoHotspots = (scene.hotspots || []).filter((h) => h.type === 'info');
  const navHotspots = (scene.hotspots || []).filter((h) => h.type === 'navigation');
  const overlayTexts = (scene.textOverlays || []).map((o) => o.text.trim()).filter(Boolean);

  const roomCodes: string[] = [];
  const infoHighlights: string[] = [];
  const rawKeywords: string[] = [scene.name, tourName];

  infoHotspots.forEach((hs) => {
    const title = (hs.title || '').trim();
    const desc = (hs.description || '').replace(/\s+/g, ' ').trim();
    if (title) {
      roomCodes.push(title);
      rawKeywords.push(title);
    }
    if (desc) {
      rawKeywords.push(desc);
    }
    if (title && desc) {
      const shortDesc = desc.length > 52 ? `${desc.slice(0, 49)}...` : desc;
      infoHighlights.push(`${title}: ${shortDesc}`);
    } else if (title || desc) {
      infoHighlights.push(title || desc);
    }
  });

  navHotspots.forEach((hs) => {
    if (hs.title) rawKeywords.push(hs.title);
  });
  overlayTexts.forEach((t) => rawKeywords.push(t));

  // Build smart, human-friendly title if ClearPano scene name is generic ("Scene 4", etc.)
  const isGenericSceneName = /^scene\s*\d+$/i.test(scene.name.trim());
  let displayTitle = scene.name;
  let subtitle = `${tourName} · 360° View`;
  let category = 'Campus Scene';

  if (infoHotspots.length > 0) {
    const primaryInfo = infoHotspots[0];
    const primaryDesc = (primaryInfo.description || '').replace(/\s+/g, ' ').trim();
    const firstLine = primaryDesc.split(/[\n,]/)[0].trim();
    const shortLabel =
      firstLine.length > 34 ? `${firstLine.slice(0, 31)}...` : firstLine;

    if (isGenericSceneName) {
      displayTitle = shortLabel
        ? `${primaryInfo.title ? `${primaryInfo.title} · ` : ''}${shortLabel}`
        : `${scene.name} · ${primaryInfo.title || tourName}`;
    }
    subtitle = infoHighlights.join('  •  ');
    if (/lab/i.test(primaryDesc)) category = 'Lab';
    else if (/tpo|dean|cell|progression|industry/i.test(primaryDesc)) category = 'TPO & Office';
  } else if (isGenericSceneName) {
    const num = parseInt(scene.name.replace(/\D/g, ''), 10);
    if (num === 1) {
      displayTitle = 'Main Entrance & A1 Corridor';
      subtitle = `${scene.name} · Tour Starting Point · Connects to ${navHotspots.map((h) => h.title).join(', ') || 'Corridor'}`;
      rawKeywords.push('entrance', 'start', 'corridor', 'main', 'hallway', 'jspm');
    } else if (num === 2) {
      displayTitle = 'A1 Floor Staircase & Lobby';
      subtitle = `${scene.name} · Walkthrough Corridor · Connects to ${navHotspots.map((h) => h.title).join(', ')}`;
      rawKeywords.push('stairs', 'staircase', 'lobby', 'corridor', 'floor');
    } else if (num === 3) {
      displayTitle = 'A1 Wing Central Corridor';
      subtitle = `${scene.name} · Corridor · Leads to Project Lab & TPO`;
      rawKeywords.push('corridor', 'wing', 'hallway', 'a1');
    } else {
      subtitle = `${scene.name} · Connects to ${navHotspots.map((h) => h.title).join(', ') || tourName}`;
    }
  }

  // Helpful synonyms for common student queries
  if (/cyber/i.test(rawKeywords.join(' '))) rawKeywords.push('security', 'cybersecurity', 'cs', 'it lab');
  if (/artificial/i.test(rawKeywords.join(' '))) rawKeywords.push('ai', 'ml', 'ai lab', 'artificial intelligence');
  if (/tpo|progression/i.test(rawKeywords.join(' '))) rawKeywords.push('tpo', 'placement', 'training', 'dean', 'industry');
  if (/self learning/i.test(rawKeywords.join(' '))) rawKeywords.push('library', 'study', 'self study', 'reading');

  return {
    key: `cp:${tourToken}:${scene.id}`,
    source: 'clearpano',
    tourToken,
    sceneId: scene.id,
    sceneName: scene.name,
    displayTitle,
    subtitle,
    category,
    roomCodes,
    infoHighlights,
    keywords: Array.from(new Set(rawKeywords.filter(Boolean))),
    thumbnailUrl:
      scene.thumbnailWebpUrl ||
      scene.thumbnailUrl ||
      'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=600&q=80',
    panoramaUrl: scene.webpUrl || scene.editedImageUrl || scene.imageUrl,
    embedUrl: `https://tours.clearpano.com/${tourToken}`,
    orderIndex: index,
  };
}

export function buildSceneSearchIndex(
  toursByToken: Record<string, ClearPanoTourData>,
  campusLocations: Campus360Location[] = []
): SearchableScene[] {
  const results: SearchableScene[] = [];
  const seenKeys = new Set<string>();

  // 1. Index every individual scene from all ClearPano tours
  Object.entries(toursByToken).forEach(([token, tour]) => {
    (tour.scenes || []).forEach((scene, idx) => {
      if (scene.isFloorPlan) return;
      const item = summarizeSceneMetadata(scene, idx, tour.name || 'JSPM 360', token);
      // Merge any matching Campus360Location metadata into this scene
      const linkedLoc = campusLocations.find((l) => l.targetSceneId === scene.id);
      if (linkedLoc) {
        item.location = linkedLoc;
        item.keywords = Array.from(
          new Set([
            ...item.keywords,
            linkedLoc.name,
            linkedLoc.description,
            linkedLoc.category,
            linkedLoc.floor || '',
            ...(linkedLoc.searchTags || []),
          ].filter(Boolean))
        );
      }
      seenKeys.add(item.key);
      results.push(item);
    });
  });

  // 2. Also index Campus360Locations that are external / non-ClearPano or represent named spots
  campusLocations.forEach((loc, idx) => {
    const token = extractClearPanoToken(loc.embedUrl || loc.externalUrl);
    if (token && loc.targetSceneId && seenKeys.has(`cp:${token}:${loc.targetSceneId}`)) {
      // Already merged into the ClearPano scene above; still add a fast alias card only if non-ClearPano
      return;
    }
    if (token && toursByToken[token]) {
      // Tour scenes already indexed individually above unless it has a distinct spot URL
      return;
    }
    results.push({
      key: `loc:${loc.id}`,
      source: 'location',
      tourToken: token || '',
      sceneId: loc.targetSceneId || loc.id,
      sceneName: loc.name,
      displayTitle: loc.name,
      subtitle: loc.description,
      category: loc.category || 'Campus Spot',
      roomCodes: loc.roomId ? [loc.roomId] : [],
      infoHighlights: [loc.floor || loc.category].filter(Boolean) as string[],
      keywords: [
        loc.name,
        loc.description,
        loc.category,
        loc.floor || '',
        ...(loc.searchTags || []),
      ].filter(Boolean),
      thumbnailUrl: loc.thumbnail,
      embedUrl: loc.embedUrl || loc.externalUrl || 'https://tours.clearpano.com/I4EFHxcx',
      location: loc,
      orderIndex: 100 + idx,
    });
  });

  return results;
}

export function searchScenes(scenes: SearchableScene[], query: string): SceneSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return scenes.map((item) => ({
      item,
      score: 100 - item.orderIndex,
      matchReason: item.infoHighlights[0] || item.sceneName,
    }));
  }

  const qLower = trimmed.toLowerCase();
  const qCompact = normalizeCompact(trimmed);
  const qTokens = normalizeWords(trimmed).split(' ').filter(Boolean);

  const scored: SceneSearchResult[] = [];

  for (const item of scenes) {
    const titleLower = item.displayTitle.toLowerCase();
    const sceneNameLower = item.sceneName.toLowerCase();
    const titleCompact = normalizeCompact(item.displayTitle);
    const sceneCompact = normalizeCompact(item.sceneName);
    const allText = `${item.sceneName} ${item.displayTitle} ${item.subtitle} ${item.keywords.join(' ')}`.toLowerCase();
    const allCompact = normalizeCompact(allText);
    const allWords = normalizeWords(allText).split(' ').filter(Boolean);

    let score = 0;
    let matchReason = '';

    // Exact or compact match on scene name or room code
    if (sceneNameLower === qLower || sceneCompact === qCompact) {
      score += 120;
      matchReason = `Exact scene: ${item.sceneName}`;
    } else if (item.roomCodes.some((rc) => normalizeCompact(rc) === qCompact)) {
      const matchedCode = item.roomCodes.find((rc) => normalizeCompact(rc) === qCompact)!;
      score += 115;
      matchReason = `Room ${matchedCode}`;
    } else if (titleLower.startsWith(qLower) || titleCompact.startsWith(qCompact)) {
      score += 100;
      matchReason = item.infoHighlights[0] || item.sceneName;
    } else if (titleLower.includes(qLower) || titleCompact.includes(qCompact)) {
      score += 85;
      matchReason = item.infoHighlights[0] || item.displayTitle;
    } else if (allText.includes(qLower) || (qCompact.length >= 2 && allCompact.includes(qCompact))) {
      score += 70;
      const hitInfo = item.infoHighlights.find((h) => normalizeCompact(h).includes(qCompact) || h.toLowerCase().includes(qLower));
      matchReason = hitInfo || `Contains "${trimmed}"`;
    }

    // Multi-token + fuzzy matching across all tokens
    let tokenMatches = 0;
    for (const tok of qTokens) {
      if (allWords.some((w) => w.startsWith(tok))) {
        tokenMatches++;
        score += 22;
      } else if (allWords.some((w) => w.includes(tok)) || allCompact.includes(tok)) {
        tokenMatches++;
        score += 15;
      } else if (tok.length >= 3) {
        const fuzzyWord = allWords.find((w) => editDistance(tok, w) <= (tok.length >= 5 ? 2 : 1));
        if (fuzzyWord) {
          tokenMatches++;
          score += 10;
          if (!matchReason) matchReason = `Similar to "${fuzzyWord}"`;
        }
      }
    }

    // Require strong match if multi-word query
    if (qTokens.length > 1 && tokenMatches === qTokens.length) {
      score += 30;
    }

    if (score > 0 && (tokenMatches > 0 || allCompact.includes(qCompact))) {
      scored.push({
        item,
        score,
        matchReason: matchReason || item.infoHighlights[0] || item.sceneName,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.orderIndex - b.item.orderIndex);
  return scored;
}

/**
 * Generates concise autocomplete phrase suggestions as the user types.
 */
export function getAutocompleteSuggestions(scenes: SearchableScene[], query: string): string[] {
  const candidates = new Set<string>();
  scenes.forEach((s) => {
    candidates.add(s.sceneName);
    s.roomCodes.forEach((rc) => candidates.add(rc));
    if (s.displayTitle && s.displayTitle !== s.sceneName) {
      candidates.add(s.displayTitle);
    }
  });

  const extraPopular = [
    'Cyber security lab',
    'Artificial intelligence lab',
    'Project lab',
    'Self learning lab',
    'TPO Cell',
    'Dr. Saurabh Tayde',
    'A-113',
    'A-114',
    'A1-112',
  ];
  extraPopular.forEach((p) => candidates.add(p));

  const q = query.trim().toLowerCase();
  if (!q) {
    return ['Cyber security lab', 'AI lab (A-114)', 'Project lab', 'TPO Cell', 'Self learning lab'];
  }

  return Array.from(candidates)
    .filter((c) => c.toLowerCase().includes(q) || normalizeCompact(c).includes(normalizeCompact(q)))
    .slice(0, 6);
}

export async function loadRecentSceneIds(): Promise<string[]> {
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    } else {
      raw = await AsyncStorage.getItem(RECENT_SEARCHES_KEY);
    }
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function saveRecentSceneId(sceneId: string): Promise<string[]> {
  try {
    const prev = await loadRecentSceneIds();
    const next = [sceneId, ...prev.filter((id) => id !== sceneId)].slice(0, 5);
    const raw = JSON.stringify(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, raw);
    } else {
      await AsyncStorage.setItem(RECENT_SEARCHES_KEY, raw);
    }
    return next;
  } catch {
    return [];
  }
}
