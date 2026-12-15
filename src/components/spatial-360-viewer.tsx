import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GlassTheme } from '@/constants/glass-theme';
import { useAppTheme } from '@/context/theme-context';
import { buildClearPanoViewerHtml } from '@/components/clearpano-viewer-html';
import {
  buildSceneSearchIndex,
  ClearPanoTourData,
  extractClearPanoToken,
  FALLBACK_CLEARPANO_I4EFHXCX,
  fetchClearPanoTour,
  getAutocompleteSuggestions,
  getCachedClearPanoTour,
  loadRecentSceneIds,
  saveRecentSceneId,
  SearchableScene,
  searchScenes,
} from '@/services/scene-search-service';
import { Campus360Location } from '@/types';

interface Spatial360ViewerProps {
  visible: boolean;
  location: Campus360Location | null;
  allLocations?: Campus360Location[];
  initialSceneId?: string;
  onClose: () => void;
}

const DEFAULT_JSPM_360: Campus360Location = {
  id: 'loc_360_jspm_main',
  collegeId: 'col_jspm_tathawade',
  name: 'Explore JSPM in 360°',
  description: 'Immersive 360° Clear Pano spatial tour of JSPM Tathawade Campus',
  category: 'Campus Tour',
  targetSceneId: 'E3ABF649-F959-4F2B-8BA6-53D8E7A7A29F',
  thumbnail:
    'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=600&q=80',
  embedUrl: 'https://tours.clearpano.com/I4EFHxcx',
  externalUrl: 'https://tours.clearpano.com/I4EFHxcx',
  active: true,
  displayOrder: 0,
};

function hasPlayablePanoramaUrls(tour: ClearPanoTourData | null): boolean {
  if (!tour?.scenes?.length) return false;
  // Verify at least one scene has an authentic CloudFront/S3 URL (not a stub fallback)
  return tour.scenes.some(
    (s) =>
      (s.webpUrl && !s.webpUrl.endsWith('/pano.webp')) ||
      (s.imageUrl && !s.imageUrl.endsWith('/pano.webp')) ||
      Boolean(s.editedImageUrl)
  );
}

export function Spatial360Viewer({
  visible,
  location,
  allLocations = [],
  initialSceneId,
  onClose,
}: Spatial360ViewerProps) {
  const { glass } = useAppTheme();
  const styles = useMemo(() => createStyles(glass), [glass]);

  const [currentSpot, setCurrentSpot] = useState<Campus360Location>(
    location || DEFAULT_JSPM_360
  );
  const [toursByToken, setToursByToken] = useState<Record<string, ClearPanoTourData>>({
    I4EFHxcx: FALLBACK_CLEARPANO_I4EFHXCX,
  });
  const [activeSceneId, setActiveSceneId] = useState<string>(
    initialSceneId || location?.targetSceneId || ''
  );
  const [useOfficialIframe, setUseOfficialIframe] = useState(false);
  const [loadingIframe, setLoadingIframe] = useState(true);

  // Scene search engine state
  const [sceneQuery, setSceneQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  const iframeRef = useRef<any>(null);
  const loadedWebGlTokenRef = useRef<string>('');
  const initialWebGlSceneRef = useRef<string>('');

  // Sync incoming props when viewer opens
  useEffect(() => {
    if (!visible) return;
    const spot = location || DEFAULT_JSPM_360;
    setCurrentSpot(spot);
    const nextScene =
      initialSceneId ||
      spot.targetSceneId ||
      '';
    if (nextScene) {
      setActiveSceneId(nextScene);
    }
    setSceneQuery('');
    setSearchFocused(false);
    setUseOfficialIframe(false);
    loadedWebGlTokenRef.current = '';
    initialWebGlSceneRef.current = nextScene;
  }, [visible, location, initialSceneId]);

  // Load live ClearPano tour JSON & recent scene searches
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;

    const tokens = new Set<string>(['I4EFHxcx']);
    if (location) {
      const t = extractClearPanoToken(location.embedUrl || location.externalUrl);
      if (t) tokens.add(t);
    }
    allLocations.forEach((loc) => {
      const t = extractClearPanoToken(loc.embedUrl || loc.externalUrl);
      if (t) tokens.add(t);
    });

    loadRecentSceneIds().then((ids) => {
      if (!cancelled) setRecentIds(ids);
    });

    tokens.forEach(async (token) => {
      const cached = await getCachedClearPanoTour(token);
      if (!cancelled && cached) {
        setToursByToken((prev) => ({ ...prev, [token]: cached }));
      }
      const live = await fetchClearPanoTour(token);
      if (!cancelled && live) {
        setToursByToken((prev) => ({ ...prev, [token]: live }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [visible, location, allLocations]);

  // Listen for scene changes coming back from the WebGL 360° canvas
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === 'CLEARPANO_SCENE_CHANGE' && e.data.sceneId) {
        setActiveSceneId(e.data.sceneId);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [visible]);

  // Safety auto-dismiss loader so user is never blocked
  useEffect(() => {
    if (visible) {
      setLoadingIframe(true);
      const timer = setTimeout(() => setLoadingIframe(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [visible, currentSpot, useOfficialIframe]);

  // Build searchable scene index across all scenes + campus spots
  const indexedScenes = useMemo(
    () => buildSceneSearchIndex(toursByToken, allLocations),
    [toursByToken, allLocations]
  );

  // Ranked search results & live typing completions
  const searchResults = useMemo(
    () => searchScenes(indexedScenes, sceneQuery),
    [indexedScenes, sceneQuery]
  );

  const typingChips = useMemo(
    () => getAutocompleteSuggestions(indexedScenes, sceneQuery),
    [indexedScenes, sceneQuery]
  );

  const recentScenes = useMemo(
    () =>
      recentIds
        .map((id) => indexedScenes.find((s) => s.sceneId === id))
        .filter((x): x is SearchableScene => Boolean(x)),
    [recentIds, indexedScenes]
  );

  const activeSceneItem = useMemo(
    () =>
      indexedScenes.find((s) => s.sceneId === activeSceneId) ||
      indexedScenes[0] ||
      null,
    [indexedScenes, activeSceneId]
  );

  const activeToken =
    extractClearPanoToken(
      activeSceneItem?.embedUrl || currentSpot.embedUrl || currentSpot.externalUrl
    ) || 'I4EFHxcx';
  const activeTour = toursByToken[activeToken] || null;
  const canUseDirectWebGl =
    Platform.OS === 'web' && !useOfficialIframe && hasPlayablePanoramaUrls(activeTour);

  // Build srcDoc once per tour load, then jump scenes instantaneously via postMessage
  const webGlSrcDoc = useMemo(() => {
    if (!canUseDirectWebGl || !activeTour) return '';
    if (loadedWebGlTokenRef.current !== activeToken) {
      loadedWebGlTokenRef.current = activeToken;
      initialWebGlSceneRef.current =
        activeSceneId || activeTour.startingPanoramaId || activeTour.scenes[0]?.id || '';
    }
    return buildClearPanoViewerHtml(activeTour, initialWebGlSceneRef.current);
  }, [canUseDirectWebGl, activeTour, activeToken]);

  // Push postMessage whenever user selects a scene in the running WebGL viewer
  useEffect(() => {
    if (!canUseDirectWebGl || !activeSceneId || Platform.OS !== 'web') return;
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'GO_TO_SCENE', sceneId: activeSceneId },
        '*'
      );
    } catch {}
  }, [canUseDirectWebGl, activeSceneId]);

  if (!visible) return null;

  const experienceUrl =
    activeSceneItem?.embedUrl ||
    currentSpot.embedUrl ||
    currentSpot.externalUrl ||
    'https://tours.clearpano.com/I4EFHxcx';

  const handleSelectScene = async (item: SearchableScene) => {
    if (item.location) {
      setCurrentSpot(item.location);
    }
    setActiveSceneId(item.sceneId);
    setSceneQuery('');
    setSearchFocused(false);
    setHighlightedIdx(0);

    // If user jumped to a different ClearPano tour or custom non-ClearPano URL
    if (item.source === 'location' && !item.tourToken) {
      setUseOfficialIframe(true);
    } else if (item.tourToken && item.tourToken !== activeToken) {
      loadedWebGlTokenRef.current = '';
      initialWebGlSceneRef.current = item.sceneId;
    }

    const updatedRecents = await saveRecentSceneId(item.sceneId);
    if (updatedRecents.length) setRecentIds(updatedRecents);
  };

  const handleSearchKeyPress = (e: any) => {
    if (Platform.OS !== 'web') return;
    const key = e?.nativeEvent?.key;
    const list = searchResults.slice(0, 8);
    if (key === 'ArrowDown') {
      e.preventDefault?.();
      setHighlightedIdx((prev) => (list.length ? (prev + 1) % list.length : 0));
    } else if (key === 'ArrowUp') {
      e.preventDefault?.();
      setHighlightedIdx((prev) =>
        list.length ? (prev - 1 + list.length) % list.length : 0
      );
    } else if (key === 'Enter' && list.length > 0) {
      e.preventDefault?.();
      const chosen = list[Math.min(highlightedIdx, list.length - 1)];
      if (chosen) handleSelectScene(chosen.item);
    } else if (key === 'Escape') {
      setSearchFocused(false);
    }
  };

  const showDropdown = searchFocused || sceneQuery.trim().length > 0;
  const dropdownItems = searchResults.slice(0, 8);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          Platform.OS === 'web' &&
            ({
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 999999,
            } as any),
        ]}
      >
        {/* TOP BAR */}
        <View style={styles.topBar}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.85 }]}
            onPress={onClose}
          >
            <Ionicons name="arrow-back" size={16} color="#FFFFFF" />
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>

          <View style={styles.titleCenter}>
            <View style={styles.brandBadge}>
              <Ionicons name="scan" size={11} color={glass.purple} />
              <Text style={styles.brandBadgeText}>360° SCENE SEARCH ENGINE</Text>
            </View>
            <Text style={styles.locationTitle} numberOfLines={1}>
              {activeSceneItem
                ? `${activeSceneItem.sceneName} · ${activeSceneItem.displayTitle}`
                : currentSpot.name || 'Explore JSPM in 360°'}
            </Text>
          </View>

          <View style={styles.topRightActions}>
            {Platform.OS === 'web' && hasPlayablePanoramaUrls(activeTour) && (
              <Pressable
                style={styles.modeToggleBtn}
                onPress={() => setUseOfficialIframe((v) => !v)}
              >
                <Ionicons
                  name={useOfficialIframe ? 'search' : 'globe-outline'}
                  size={14}
                  color={glass.purple}
                />
                <Text style={styles.modeToggleText}>
                  {useOfficialIframe ? 'Direct Jump' : 'ClearPano'}
                </Text>
              </Pressable>
            )}

            <Pressable
              style={({ pressed }) => [styles.closeCircleBtn, pressed && { opacity: 0.8 }]}
              onPress={onClose}
            >
              <Ionicons name="close" size={19} color={glass.text} />
            </Pressable>
          </View>
        </View>

        {/* SCENE SEARCH ENGINE + LIVE AUTOCOMPLETE */}
        <View style={styles.searchEngineSection}>
          <View
            style={[
              styles.searchInputBar,
              searchFocused && { borderColor: glass.purpleBright },
            ]}
          >
            <Ionicons
              name="search"
              size={18}
              color={searchFocused ? glass.purpleBright : glass.textMuted}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search any scene, lab, room (e.g. Cyber security, A-113, AI lab, TPO, Scene 5)..."
              placeholderTextColor={glass.textDim}
              value={sceneQuery}
              onChangeText={(txt) => {
                setSceneQuery(txt);
                setHighlightedIdx(0);
              }}
              onFocus={() => setSearchFocused(true)}
              onKeyPress={handleSearchKeyPress}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {sceneQuery.length > 0 ? (
              <Pressable
                onPress={() => {
                  setSceneQuery('');
                  setHighlightedIdx(0);
                }}
                style={styles.clearBtn}
              >
                <Ionicons name="close-circle" size={18} color={glass.textMuted} />
              </Pressable>
            ) : (
              <View style={styles.indexCountPill}>
                <Text style={styles.indexCountText}>
                  {indexedScenes.length} scenes
                </Text>
              </View>
            )}
          </View>

          {/* Live Typing Suggestion Chips */}
          {showDropdown && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.suggestionChipsRow}
              keyboardShouldPersistTaps="handled"
            >
              {typingChips.map((chip) => (
                <Pressable
                  key={chip}
                  style={styles.suggestionChip}
                  onPress={() => {
                    const cleanChip = chip.replace(/\s*\(.*?\)\s*/g, '').trim();
                    setSceneQuery(cleanChip);
                    const instant = searchScenes(indexedScenes, cleanChip);
                    if (instant.length === 1) {
                      handleSelectScene(instant[0].item);
                    }
                  }}
                >
                  <Ionicons name="sparkles" size={11} color={glass.purple} />
                  <Text style={styles.suggestionChipText}>{chip}</Text>
                </Pressable>
              ))}
              <Pressable
                style={styles.closeSearchChip}
                onPress={() => {
                  setSearchFocused(false);
                  setSceneQuery('');
                }}
              >
                <Text style={styles.closeSearchChipText}>Hide</Text>
              </Pressable>
            </ScrollView>
          )}

          {/* Autocomplete Results Dropdown */}
          {showDropdown && (
            <View style={styles.dropdownPanel}>
              <ScrollView
                style={{ maxHeight: 310 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
              >
                {!sceneQuery.trim() && recentScenes.length > 0 && (
                  <View style={styles.dropdownSectionHeader}>
                    <Ionicons name="time-outline" size={12} color={glass.textMuted} />
                    <Text style={styles.dropdownSectionLabel}>RECENTLY VIEWED SCENES</Text>
                  </View>
                )}

                {!sceneQuery.trim() &&
                  recentScenes.map((item) => (
                    <Pressable
                      key={`recent-${item.key}`}
                      style={styles.suggestionRow}
                      onPress={() => handleSelectScene(item)}
                    >
                      <Image
                        source={{ uri: item.thumbnailUrl }}
                        style={styles.suggestionThumb}
                      />
                      <View style={styles.suggestionInfo}>
                        <Text style={styles.suggestionTitle} numberOfLines={1}>
                          {item.displayTitle}
                        </Text>
                        <Text style={styles.suggestionSub} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                      <View style={styles.sceneTagPill}>
                        <Text style={styles.sceneTagText}>{item.sceneName}</Text>
                      </View>
                    </Pressable>
                  ))}

                <View style={styles.dropdownSectionHeader}>
                  <Ionicons name="compass-outline" size={12} color={glass.purple} />
                  <Text style={styles.dropdownSectionLabel}>
                    {sceneQuery.trim()
                      ? `${dropdownItems.length} MATCHING SCENE${dropdownItems.length === 1 ? '' : 'S'}`
                      : 'ALL AVAILABLE 360° SCENES'}
                  </Text>
                </View>

                {dropdownItems.length === 0 ? (
                  <View style={styles.emptySearchBox}>
                    <Ionicons name="search-outline" size={24} color={glass.textDim} />
                    <Text style={styles.emptySearchText}>
                      No scene matched "{sceneQuery}". Try "Cyber security", "A-113", "AI lab", "Project lab", or "Scene 5".
                    </Text>
                  </View>
                ) : (
                  dropdownItems.map(({ item, matchReason }, idx) => {
                    const isActive = item.sceneId === activeSceneId;
                    const isHighlighted = idx === highlightedIdx && sceneQuery.trim().length > 0;
                    return (
                      <Pressable
                        key={item.key}
                        style={({ pressed }) => [
                          styles.suggestionRow,
                          isHighlighted && styles.suggestionRowHighlighted,
                          isActive && styles.suggestionRowActive,
                          pressed && { opacity: 0.85 },
                        ]}
                        onPress={() => handleSelectScene(item)}
                      >
                        <Image
                          source={{ uri: item.thumbnailUrl }}
                          style={styles.suggestionThumb}
                        />
                        <View style={styles.suggestionInfo}>
                          <View style={styles.suggestionTitleRow}>
                            <Text style={styles.suggestionTitle} numberOfLines={1}>
                              {item.displayTitle}
                            </Text>
                            <View style={styles.categoryBadge}>
                              <Text style={styles.categoryBadgeText}>{item.category}</Text>
                            </View>
                          </View>
                          <Text style={styles.suggestionSub} numberOfLines={1}>
                            {item.subtitle}
                          </Text>
                          <Text style={styles.matchReasonText} numberOfLines={1}>
                            ↳ {matchReason}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.sceneTagPill,
                            isActive && { backgroundColor: glass.purpleBright },
                          ]}
                        >
                          <Text
                            style={[
                              styles.sceneTagText,
                              isActive && { color: '#FFFFFF' },
                            ]}
                          >
                            {item.sceneName}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          )}
        </View>

        {/* QUICK SCENE PILLS BAR */}
        <View style={styles.spotsBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.spotsScroll}
          >
            {indexedScenes.map((sceneItem) => {
              const isSelected = activeSceneId
                ? sceneItem.sceneId === activeSceneId
                : indexedScenes[0]?.key === sceneItem.key;
              return (
                <Pressable
                  key={sceneItem.key}
                  style={[styles.spotChip, isSelected && styles.spotChipActive]}
                  onPress={() => handleSelectScene(sceneItem)}
                >
                  <Ionicons
                    name={isSelected ? 'navigate-circle' : 'location-outline'}
                    size={13}
                    color={isSelected ? '#FFFFFF' : glass.purple}
                  />
                  <Text
                    style={[styles.spotChipText, isSelected && styles.spotChipTextActive]}
                    numberOfLines={1}
                  >
                    {sceneItem.sceneName === sceneItem.displayTitle
                      ? sceneItem.sceneName
                      : `${sceneItem.sceneName} · ${sceneItem.displayTitle}`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* 360 CANVAS EMBED */}
        <View style={styles.canvasContainer}>
          {Platform.OS === 'web' ? (
            <View style={styles.iframeContainer}>
              {loadingIframe && (
                <View style={styles.loadingOverlay} pointerEvents="none">
                  <ActivityIndicator size="large" color={glass.purpleBright} />
                  <Text style={styles.loadingText}>
                    Loading 360° Scene{activeSceneItem ? `: ${activeSceneItem.displayTitle}` : ''}...
                  </Text>
                </View>
              )}
              {canUseDirectWebGl ? (
                /* @ts-ignore: Interactive WebGL 360 viewer jumping directly to any searched scene */
                <iframe
                  ref={iframeRef}
                  key={`webgl-${activeToken}`}
                  srcDoc={webGlSrcDoc}
                  title={activeSceneItem?.displayTitle || 'Campus 360 Scene Viewer'}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    backgroundColor: '#070510',
                  }}
                  onLoad={() => setLoadingIframe(false)}
                  allow="accelerometer; gyroscope; magnetometer; vr; xr; fullscreen; autoplay"
                  allowFullScreen
                />
              ) : (
                /* @ts-ignore: Fallback ClearPano or external 360 embed */
                <iframe
                  src={experienceUrl}
                  title={currentSpot.name || 'Clear Pano 360 Campus Experience'}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    backgroundColor: '#070510',
                  }}
                  onLoad={() => setLoadingIframe(false)}
                  allow="accelerometer; gyroscope; magnetometer; vr; xr; fullscreen; autoplay; execution-while-out-of-viewport; execution-while-not-rendered"
                  allowFullScreen
                />
              )}
            </View>
          ) : (
            <View style={styles.nativeFallback}>
              <View style={styles.fallbackIcon}>
                <Ionicons name="cube-outline" size={54} color={glass.purple} />
              </View>
              <Text style={styles.fallbackTitle}>
                {activeSceneItem?.displayTitle || currentSpot.name}
              </Text>
              <Text style={styles.fallbackDesc}>
                {activeSceneItem?.subtitle ||
                  currentSpot.description ||
                  'Clear Pano 360° Interactive Campus Tour'}
              </Text>
              <Pressable
                style={styles.openInAppBtn}
                onPress={() => {
                  if (experienceUrl) {
                    WebBrowser.openBrowserAsync(experienceUrl, {
                      presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
                      toolbarColor: glass.bg,
                    });
                  }
                }}
              >
                <Ionicons name="scan" size={18} color="#FFFFFF" />
                <Text style={styles.openInAppBtnText}>Open In-App 360° View</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* BOTTOM HUD CONTROLS */}
        <View style={styles.bottomHud}>
          <View style={styles.hudLeft}>
            <Ionicons name="compass-outline" size={16} color={glass.purple} />
            <Text style={styles.hudText} numberOfLines={1}>
              Tap arrows or ▶ Play Tour for smooth video walkthrough • Search any room or scene above.
            </Text>
          </View>

          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>
              {canUseDirectWebGl ? 'DIRECT SCENE JUMP' : 'IN-APP 360°'}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (glass: GlassTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: glass.bg,
      width: '100%',
      height: '100%',
    },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingTop: Platform.OS === 'ios' ? 46 : 10,
      paddingBottom: 10,
      backgroundColor: glass.bgElevated,
      borderBottomWidth: 1,
      borderBottomColor: glass.border,
      zIndex: 40,
      gap: 8,
    },
    backButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: glass.purpleBright,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
    },
    backButtonText: {
      fontSize: 12,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    titleCenter: {
      alignItems: 'center',
      flex: 1,
      paddingHorizontal: 6,
    },
    brandBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: glass.purpleDim,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: glass.borderPurple,
      marginBottom: 2,
    },
    brandBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: glass.purple,
      letterSpacing: 0.7,
    },
    locationTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: glass.text,
    },
    topRightActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modeToggleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: glass.bgLayer,
      borderWidth: 1,
      borderColor: glass.borderPurple,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 10,
    },
    modeToggleText: {
      fontSize: 11,
      fontWeight: '700',
      color: glass.purple,
    },
    closeCircleBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: glass.bgLayer,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: glass.border,
    },
    // Search Engine Section
    searchEngineSection: {
      backgroundColor: glass.bgElevated,
      paddingHorizontal: 14,
      paddingTop: 8,
      paddingBottom: 8,
      borderBottomWidth: 1,
      borderBottomColor: glass.border,
      zIndex: 50,
    },
    searchInputBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: glass.bgInput,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: glass.border,
      paddingHorizontal: 12,
      height: 44,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: 13,
      fontWeight: '500',
      color: glass.text,
      height: '100%',
    },
    clearBtn: {
      padding: 4,
    },
    indexCountPill: {
      backgroundColor: glass.purpleDim,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: glass.borderPurple,
    },
    indexCountText: {
      fontSize: 10,
      fontWeight: '800',
      color: glass.purple,
    },
    suggestionChipsRow: {
      gap: 6,
      paddingTop: 8,
      paddingBottom: 2,
      alignItems: 'center',
    },
    suggestionChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: glass.purpleDim,
      borderWidth: 1,
      borderColor: glass.borderPurple,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    suggestionChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: glass.purple,
    },
    closeSearchChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: glass.bgLayer,
      borderWidth: 1,
      borderColor: glass.border,
    },
    closeSearchChipText: {
      fontSize: 11,
      fontWeight: '600',
      color: glass.textMuted,
    },
    dropdownPanel: {
      marginTop: 8,
      backgroundColor: glass.bgModalCard,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: glass.borderStrong,
      overflow: 'hidden',
      ...glass.cardShadowElevated,
    },
    dropdownSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: glass.bgLayer,
      borderBottomWidth: 1,
      borderBottomColor: glass.borderSubtle,
    },
    dropdownSectionLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: glass.textMuted,
      letterSpacing: 0.7,
    },
    suggestionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: glass.borderSubtle,
    },
    suggestionRowHighlighted: {
      backgroundColor: glass.purpleDim,
    },
    suggestionRowActive: {
      backgroundColor: glass.purpleDim,
    },
    suggestionThumb: {
      width: 56,
      height: 38,
      borderRadius: 8,
      backgroundColor: glass.bgLayer,
    },
    suggestionInfo: {
      flex: 1,
      minWidth: 0,
    },
    suggestionTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    suggestionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: glass.text,
      flexShrink: 1,
    },
    categoryBadge: {
      backgroundColor: glass.tealDim,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    categoryBadgeText: {
      fontSize: 9,
      fontWeight: '800',
      color: glass.teal,
    },
    suggestionSub: {
      fontSize: 11,
      color: glass.textMuted,
      marginTop: 2,
    },
    matchReasonText: {
      fontSize: 10,
      fontWeight: '600',
      color: glass.purple,
      marginTop: 2,
    },
    sceneTagPill: {
      backgroundColor: glass.purpleDim,
      borderWidth: 1,
      borderColor: glass.borderPurple,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    sceneTagText: {
      fontSize: 10,
      fontWeight: '800',
      color: glass.purple,
    },
    emptySearchBox: {
      alignItems: 'center',
      padding: 20,
      gap: 8,
    },
    emptySearchText: {
      fontSize: 12,
      color: glass.textMuted,
      textAlign: 'center',
      lineHeight: 17,
    },
    // Quick Scene Strip
    spotsBar: {
      backgroundColor: glass.bg,
      borderBottomWidth: 1,
      borderBottomColor: glass.border,
      paddingVertical: 7,
      zIndex: 20,
    },
    spotsScroll: {
      paddingHorizontal: 14,
      gap: 8,
    },
    spotChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 20,
      backgroundColor: glass.bgCard,
      borderWidth: 1,
      borderColor: glass.border,
      maxWidth: 230,
    },
    spotChipActive: {
      backgroundColor: glass.purpleBright,
      borderColor: glass.purpleBright,
    },
    spotChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: glass.textSub,
    },
    spotChipTextActive: {
      color: '#FFFFFF',
      fontWeight: '800',
    },
    canvasContainer: {
      flex: 1,
      position: 'relative',
      backgroundColor: '#070510',
      overflow: 'hidden',
    },
    iframeContainer: {
      position: 'relative',
      flex: 1,
      width: '100%',
      height: '100%',
      minHeight: 360,
    },
    loadingOverlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: glass.bg,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 5,
    },
    loadingText: {
      color: glass.purple,
      fontSize: 13,
      fontWeight: '700',
      marginTop: 12,
      letterSpacing: 0.4,
    },
    nativeFallback: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 30,
      backgroundColor: glass.bg,
    },
    fallbackIcon: {
      width: 90,
      height: 90,
      borderRadius: 45,
      backgroundColor: glass.purpleDim,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: glass.purple,
      marginBottom: 16,
    },
    fallbackTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: glass.text,
      textAlign: 'center',
    },
    fallbackDesc: {
      fontSize: 13,
      color: glass.textMuted,
      textAlign: 'center',
      marginTop: 6,
      marginBottom: 16,
    },
    openInAppBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: glass.purpleBright,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 10,
      marginTop: 10,
    },
    openInAppBtnText: {
      color: '#FFFFFF',
      fontWeight: '700',
      fontSize: 14,
    },
    bottomHud: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 9,
      backgroundColor: glass.bgElevated,
      borderTopWidth: 1,
      borderTopColor: glass.border,
      gap: 10,
    },
    hudLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      flex: 1,
    },
    hudText: {
      fontSize: 11,
      color: glass.textMuted,
      fontWeight: '500',
      flex: 1,
    },
    livePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: glass.purpleDim,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: glass.borderPurple,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: glass.tealBright,
    },
    liveText: {
      fontSize: 9,
      fontWeight: '800',
      color: glass.purple,
      letterSpacing: 0.5,
    },
  });
