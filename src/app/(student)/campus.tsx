import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Linking,
} from 'react-native';

import { GlassTheme } from '@/constants/glass-theme';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { DataService } from '@/services/data-service';
import {
  buildSceneSearchIndex,
  ClearPanoTourData,
  extractClearPanoToken,
  FALLBACK_CLEARPANO_I4EFHXCX,
  fetchClearPanoTour,
  getAutocompleteSuggestions,
  getCachedClearPanoTour,
  SearchableScene,
  searchScenes,
} from '@/services/scene-search-service';
import { SEED_360_LOCATIONS, SEED_ROOMS, SEED_FACULTY } from '@/services/seed-data';
import { Room, Faculty, Campus360Location } from '@/types';
import { Spatial360Viewer } from '@/components/spatial-360-viewer';
import { CampusContactsModal } from '@/components/campus-contacts-modal';
import { LostFoundModal } from '@/components/lost-found-modal';
import {
  GlassCard,
  GlassView,
  GlassBadge,
  GlassPill,
  GlassButton,
  GlassSearchBar,
  GlassSectionHeader,
  GlassDivider,
  GlassModal,
} from '@/components/ui/glass-components';

export default function CampusScreen() {
  const { college } = useAuth();
  const { glass } = useAppTheme();
  const styles = useMemo(() => createStyles(glass), [glass]);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const [rooms, setRooms] = useState<Room[]>(SEED_ROOMS);
  const [faculty, setFaculty] = useState<Faculty[]>(SEED_FACULTY);
  const [locations360, setLocations360] = useState<Campus360Location[]>(SEED_360_LOCATIONS);
  const [selected360Spot, setSelected360Spot] = useState<Campus360Location | null>(null);
  const [selectedInitialSceneId, setSelectedInitialSceneId] = useState<string | undefined>(undefined);
  const [toursByToken, setToursByToken] = useState<Record<string, ClearPanoTourData>>({
    I4EFHxcx: FALLBACK_CLEARPANO_I4EFHXCX,
  });
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [showLostFoundModal, setShowLostFoundModal] = useState(false);

  const filters = ['All', 'Rooms', 'Labs', 'Faculty', 'Departments'];

  const loadData = async () => {
    if (!college) return;
    try {
      const r = await DataService.getRooms(college.id, searchQuery, activeFilter);
      setRooms(r.length > 0 ? r : SEED_ROOMS);

      const f = await DataService.getFaculty(college.id, searchQuery);
      setFaculty(f.length > 0 ? f : SEED_FACULTY);

      const locs = await DataService.get360Locations(college.id);
      setLocations360(locs.length > 0 ? locs : SEED_360_LOCATIONS);
    } catch (e) {
      console.error('Error loading campus places:', e);
    }
  };

  useEffect(() => {
    loadData();
  }, [college, searchQuery, activeFilter]);

  // Fetch & index all ClearPano tour scenes so Campus search suggests individual scenes live
  useEffect(() => {
    let cancelled = false;
    const tokens = new Set<string>(['I4EFHxcx']);
    locations360.forEach((loc) => {
      const t = extractClearPanoToken(loc.embedUrl || loc.externalUrl);
      if (t) tokens.add(t);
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
  }, [locations360]);

  const indexedScenes = useMemo(
    () => buildSceneSearchIndex(toursByToken, locations360),
    [toursByToken, locations360]
  );

  const sceneSuggestions = useMemo(
    () => searchScenes(indexedScenes, searchQuery).slice(0, 6),
    [indexedScenes, searchQuery]
  );

  const typingChips = useMemo(
    () => getAutocompleteSuggestions(indexedScenes, searchQuery),
    [indexedScenes, searchQuery]
  );

  const handleOpen360 = (spotId?: string, sceneId?: string) => {
    const defaultSpot: Campus360Location = {
      id: 'loc_360_jspm_main',
      collegeId: college?.id || 'col_jspm_tathawade',
      name: 'Explore JSPM in 360°',
      description: 'Immersive 360° Clear Pano spatial tour of JSPM Tathawade Campus',
      category: 'Campus Tour',
      thumbnail: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=600&q=80',
      embedUrl: 'https://tours.clearpano.com/I4EFHxcx',
      externalUrl: 'https://tours.clearpano.com/I4EFHxcx',
      active: true,
      displayOrder: 0,
    };
    const target =
      locations360.find((l) => l.id === spotId) ||
      SEED_360_LOCATIONS.find((l) => l.id === spotId) ||
      locations360[0] ||
      SEED_360_LOCATIONS[0] ||
      defaultSpot;

    setSelectedInitialSceneId(sceneId || target.targetSceneId);
    setSelected360Spot(target);
  };

  const handleOpenSearchableScene = (sceneItem: SearchableScene) => {
    setSearchFocused(false);
    const spot: Campus360Location = sceneItem.location || {
      id: sceneItem.key,
      collegeId: college?.id || 'col_jspm_tathawade',
      name: sceneItem.displayTitle,
      description: sceneItem.subtitle,
      category: sceneItem.category,
      targetSceneId: sceneItem.sceneId,
      thumbnail: sceneItem.thumbnailUrl,
      embedUrl: sceneItem.embedUrl,
      externalUrl: sceneItem.embedUrl,
      active: true,
      displayOrder: sceneItem.orderIndex,
    };
    setSelectedInitialSceneId(sceneItem.sceneId);
    setSelected360Spot(spot);
  };

  const filteredRooms = rooms.filter((room) => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Rooms') return room.type === 'Classroom';
    if (activeFilter === 'Labs') return room.type === 'Lab';
    if (activeFilter === 'Faculty') return false;
    if (activeFilter === 'Departments') return room.department === searchQuery;
    return true;
  });

  return (
    <View style={styles.safeContainer}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        {/* HEADER */}
        <GlassSectionHeader
          title="Find your place"
          subtitle="Search rooms, people, and campus corners."
          style={{ marginBottom: glass.space.lg }}
        />

        {/* SEARCH BAR */}
        <GlassSearchBar
          placeholder='Search scene, lab, room (e.g. "Cyber security", "A-113", "IT-204")'
          value={searchQuery}
          onChangeText={setSearchQuery}
          onClear={() => setSearchQuery('')}
          onFocus={() => setSearchFocused(true)}
          showFilter
          onFilter={() => setSearchFocused((v) => !v)}
        />

        {/* LIVE 360° SCENE AUTOCOMPLETE SUGGESTIONS */}
        {(searchFocused || searchQuery.trim().length > 0) && (
          <View style={styles.sceneSuggestionsBox}>
            <View style={styles.sceneSuggestionsHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="sparkles" size={13} color={glass.purple} />
                <Text style={styles.sceneSuggestionsTitle}>
                  {searchQuery.trim()
                    ? `360° Scene Matches (${sceneSuggestions.length})`
                    : `360° Scenes Search (${indexedScenes.length} indexed)`}
                </Text>
              </View>
              <Pressable onPress={() => setSearchFocused(false)}>
                <Text style={styles.sceneSuggestionsHide}>Close</Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.typingChipsRow}
              keyboardShouldPersistTaps="handled"
            >
              {typingChips.map((chip) => (
                <Pressable
                  key={chip}
                  style={styles.typingChip}
                  onPress={() => setSearchQuery(chip.replace(/\s*\(.*?\)\s*/g, '').trim())}
                >
                  <Text style={styles.typingChipText}>{chip}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {sceneSuggestions.length === 0 ? (
              <Text style={styles.sceneSuggestionsEmpty}>
                No 360° scene matched "{searchQuery}". Try "Cyber security", "A-113", "AI lab", or "Scene 5".
              </Text>
            ) : (
              sceneSuggestions.map(({ item, matchReason }) => (
                <Pressable
                  key={item.key}
                  style={({ pressed }) => [
                    styles.sceneSuggestionRow,
                    pressed && { backgroundColor: glass.purpleDim },
                  ]}
                  onPress={() => handleOpenSearchableScene(item)}
                >
                  <Image
                    source={{ uri: item.thumbnailUrl }}
                    style={styles.sceneSuggestionThumb}
                  />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.sceneSuggestionTitle} numberOfLines={1}>
                      {item.displayTitle}
                    </Text>
                    <Text style={styles.sceneSuggestionSub} numberOfLines={1}>
                      {matchReason}
                    </Text>
                  </View>
                  <View style={styles.sceneSuggestionPill}>
                    <Ionicons name="scan" size={11} color={glass.purple} />
                    <Text style={styles.sceneSuggestionPillText}>{item.sceneName}</Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>
        )}

        {/* FILTER PILLS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
          style={styles.filterScrollView}
        >
          {filters.map((filter) => {
            const isActive = activeFilter === filter;
            return (
              <GlassPill
                key={filter}
                selected={isActive}
                variant="purple"
                onPress={() => setActiveFilter(filter)}
              >
                {filter}
              </GlassPill>
            );
          })}
        </ScrollView>

        {/* HERO 360 CARD */}
        <GlassCard variant="hero" style={styles.hero360Card} onPress={() => handleOpen360('loc_360_jspm_main')}>
          <View style={styles.hero360LeftIcon}>
            <Ionicons name="image" size={28} color="#FFFFFF" />
          </View>

          <View style={styles.hero360Content}>
            <Text style={styles.hero360Title}>Explore JSPM in 360°</Text>
            <Text style={styles.hero360Subtitle}>
              Jump directly to any of {indexedScenes.length} scenes or search labs & rooms inside.
            </Text>
          </View>

          <View style={styles.hero360ArrowCircle}>
            <Ionicons
              name="arrow-up-outline"
              size={18}
              color={glass.purple}
              style={{ transform: [{ rotate: '45deg' }] }}
            />
          </View>
        </GlassCard>

        {/* QUICK 360° SCENES CAROUSEL */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickScenesRow}
          style={{ marginBottom: glass.space.lg }}
        >
          {indexedScenes.slice(0, 12).map((sceneItem) => (
            <Pressable
              key={sceneItem.key}
              style={({ pressed }) => [
                styles.quickSceneCard,
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
              ]}
              onPress={() => handleOpenSearchableScene(sceneItem)}
            >
              <Image
                source={{ uri: sceneItem.thumbnailUrl }}
                style={styles.quickSceneThumb}
              />
              <View style={styles.quickSceneBody}>
                <Text style={styles.quickSceneTag}>{sceneItem.sceneName}</Text>
                <Text style={styles.quickSceneTitle} numberOfLines={1}>
                  {sceneItem.displayTitle}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>

        {/* ── RSCOE DIRECTORY & STUDENT SERVICES ── */}
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: glass.space.lg }}>
          <GlassCard
            variant="interactive"
            style={{ flex: 1, padding: 14 }}
            onPress={() => setShowContactsModal(true)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(74, 222, 128, 0.15)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="call" size={16} color="#4ADE80" />
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: glass.text }}>Helplines</Text>
            </View>
            <Text style={{ fontSize: 11, color: glass.textMuted }}>Emergency & TPO contacts</Text>
          </GlassCard>

          <GlassCard
            variant="interactive"
            style={{ flex: 1, padding: 14 }}
            onPress={() => setShowLostFoundModal(true)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(255, 75, 166, 0.15)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="search" size={16} color={glass.purplePink} />
              </View>
              <Text style={{ fontSize: 13, fontWeight: '700', color: glass.text }}>Lost & Found</Text>
            </View>
            <Text style={{ fontSize: 11, color: glass.textMuted }}>Belongings & notices</Text>
          </GlassCard>
        </View>

        {/* POPULAR PLACES SECTION */}

        <GlassSectionHeader
          title="Popular places"
          subtitle={`${filteredRooms.length} venues`}
          action={
            <Text style={styles.sectionLink}>View all</Text>
          }
        />

        {/* PLACES LIST */}
        <View style={styles.placesList}>
          {filteredRooms.map((room) => (
            <GlassCard
              key={room.id}
              variant="interactive"
              style={styles.roomCard}
              onPress={() => setSelectedRoom(room)}
            >
              <View style={[styles.roomIconWrapper, { backgroundColor: glass.purpleDim }]}>
                <Ionicons name="location" size={22} color={glass.purple} />
              </View>

              <View style={styles.roomMainInfo}>
                <View style={styles.roomHeaderRow}>
                  <Text style={styles.roomNumberTitle}>{room.name}</Text>
                  <GlassBadge variant="purple" size="sm">{room.type}</GlassBadge>
                </View>

                <Text style={styles.roomBreadcrumb}>
                  {room.department} · {room.buildingName} · {room.floor}
                </Text>

                <Text style={styles.roomDescription} numberOfLines={2}>
                  {room.description}
                </Text>

                {room.location360Id && (
                  <Pressable
                    style={styles.room360InlineBtn}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleOpen360(room.location360Id!);
                    }}
                  >
                    <Ionicons name="scan" size={14} color={glass.purple} />
                    <Text style={styles.room360InlineText}>Open in 360°</Text>
                  </Pressable>
                )}
              </View>
            </GlassCard>
          ))}
        </View>

        {/* FACULTY DIRECTORY */}
        {(activeFilter === 'Faculty' || activeFilter === 'All') && faculty.length > 0 && (
          <>
            <GlassSectionHeader
              title="Faculty directory"
              subtitle={`${faculty.length} professors`}
            />

            <View style={styles.facultyList}>
              {faculty.map((fac) => (
                <GlassCard key={fac.id} variant="default" style={styles.facultyCard}>
                  <View style={[styles.facultyAvatarBox, { backgroundColor: glass.purpleDim }]}>
                    <Ionicons name="person" size={22} color={glass.purple} />
                  </View>
                  <View style={styles.facultyInfo}>
                    <Text style={styles.facultyName}>{fac.name}</Text>
                    <Text style={styles.facultyRole}>
                      {fac.designation} · {fac.department}
                    </Text>
                    <Text style={styles.facultySubjects}>
                      Teaches: {fac.subjects.join(', ')}
                    </Text>
                    <Text style={styles.facultyOffice}>Office: {fac.officeRoom}</Text>
                  </View>
                </GlassCard>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* 360 MODAL (Spatial Panorama Viewer) */}
      <Spatial360Viewer
        visible={!!selected360Spot}
        location={selected360Spot}
        allLocations={locations360}
        initialSceneId={selectedInitialSceneId}
        onClose={() => {
          setSelected360Spot(null);
          setSelectedInitialSceneId(undefined);
        }}
      />

      {/* ROOM DETAIL MODAL */}
      <GlassModal
        visible={!!selectedRoom}
        onClose={() => setSelectedRoom(null)}
        size="md"
      >
        {selectedRoom && (
          <View style={styles.roomModalCard}>
            <View style={styles.roomModalTop}>
              <GlassBadge variant="purple" size="sm">{selectedRoom.type}</GlassBadge>
              <Pressable onPress={() => setSelectedRoom(null)}>
                <Ionicons name="close-circle" size={24} color={glass.textMuted} />
              </Pressable>
            </View>

            <Text style={styles.roomModalTitle}>{selectedRoom.name}</Text>
            <Text style={styles.roomModalBreadcrumb}>
              {selectedRoom.department} · {selectedRoom.buildingName} · {selectedRoom.floor}
            </Text>

            {selectedRoom.departmentTeacher ? (
              <GlassView variant="subtle" style={styles.roomModalTeacher}>
                <Text style={{ fontSize: glass.fontSize.sm, fontWeight: glass.fontWeight.extrabold, color: glass.purple }}>
                  In-Charge: {selectedRoom.departmentTeacher}
                </Text>
                {selectedRoom.teacherPhone ? (
                  <Text style={{ fontSize: glass.fontSize.xs, color: glass.purple, marginTop: glass.space.xs }}>
                    Mobile: {selectedRoom.teacherPhone}
                  </Text>
                ) : null}
                {selectedRoom.teacherEmail ? (
                  <Text style={{ fontSize: glass.fontSize.xs, color: glass.textMuted, marginTop: 1 }}>
                    Email: {selectedRoom.teacherEmail}
                  </Text>
                ) : null}
              </GlassView>
            ) : null}

            <Text style={styles.roomModalDesc}>{selectedRoom.description}</Text>

            {selectedRoom.capacity && (
              <Text style={styles.roomModalCapacity}>
                Seating Capacity: {selectedRoom.capacity} students
              </Text>
            )}

            <View style={styles.roomModalActions}>
              {selectedRoom.location360Id && (
                <GlassButton
                  variant="primary"
                  size="md"
                  leftIcon={<Ionicons name="scan" size={16} color="#FFFFFF" />}
                  onPress={() => {
                    const spotId = selectedRoom.location360Id!;
                    setSelectedRoom(null);
                    handleOpen360(spotId);
                  }}
                  style={styles.roomModal360Btn}
                >
                  Open in 360°
                </GlassButton>
              )}

              <GlassButton
                variant="ghost"
                size="md"
                onPress={() => setSelectedRoom(null)}
                style={styles.roomModalDismiss}
              >
                Close
              </GlassButton>
            </View>
          </View>
        )}
      </GlassModal>

      {/* CAMPUS CONTACTS & HELPLINES MODAL */}
      <CampusContactsModal
        visible={showContactsModal}
        onClose={() => setShowContactsModal(false)}
      />

      {/* CAMPUS LOST & FOUND MODAL */}
      <LostFoundModal
        visible={showLostFoundModal}
        onClose={() => setShowLostFoundModal(false)}
      />
    </View>
  );
}


const createStyles = (glass: GlassTheme) => StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: glass.bg,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: glass.space.md,
    paddingTop: 54,
    paddingBottom: glass.space.xl,
    maxWidth: glass.maxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  filterScrollView: {
    marginBottom: glass.space.lg,
  },
  filterScroll: {
    gap: glass.space.sm,
    paddingRight: glass.space.md,
  },
  hero360Card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: glass.radius.xl,
    padding: glass.space.md,
    marginBottom: glass.space.xl,
    gap: glass.space.md,
  },
  hero360LeftIcon: {
    width: 56,
    height: 56,
    borderRadius: glass.radius.lg,
    backgroundColor: glass.purpleBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero360Content: {
    flex: 1,
  },
  hero360Title: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.xs,
  },
  hero360Subtitle: {
    fontSize: glass.fontSize.sm,
    color: glass.textSub,
    fontWeight: glass.fontWeight.medium,
    lineHeight: glass.lineHeight.normal * glass.fontSize.sm,
  },
  hero360ArrowCircle: {
    width: 40,
    height: 40,
    borderRadius: glass.radius.circle,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placesList: {
    gap: glass.space.md,
    marginBottom: glass.space.xl,
  },
  roomCard: {
    flexDirection: 'row',
    padding: glass.space.md,
    gap: glass.space.md,
  },
  roomIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: glass.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomMainInfo: {
    flex: 1,
  },
  roomHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.xs,
  },
  roomNumberTitle: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  roomBreadcrumb: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginBottom: glass.space.sm,
    fontWeight: glass.fontWeight.medium,
  },
  roomDescription: {
    fontSize: glass.fontSize.md,
    color: glass.textMuted,
    lineHeight: glass.lineHeight.normal * glass.fontSize.md,
  },
  room360InlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
    marginTop: glass.space.sm,
    alignSelf: 'flex-start',
    paddingHorizontal: glass.space.sm,
    paddingVertical: glass.space.xs,
    borderRadius: glass.radius.sm,
  },
  room360InlineText: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
  },
  facultyList: {
    gap: glass.space.md,
  },
  facultyCard: {
    flexDirection: 'row',
    padding: glass.space.md,
    gap: glass.space.md,
  },
  facultyAvatarBox: {
    width: 48,
    height: 48,
    borderRadius: glass.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  facultyInfo: {
    flex: 1,
  },
  facultyName: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  facultyRole: {
    fontSize: glass.fontSize.sm,
    color: glass.purple,
    marginTop: glass.space.xs,
    fontWeight: glass.fontWeight.semibold,
  },
  facultySubjects: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginTop: glass.space.xs,
  },
  facultyOffice: {
    fontSize: glass.fontSize.xs,
    color: glass.textDim,
    marginTop: glass.space.xs,
  },
  roomModalCard: {
    padding: glass.space.lg,
  },
  roomModalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.md,
  },
  roomModalTitle: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.sm,
  },
  roomModalBreadcrumb: {
    fontSize: glass.fontSize.md,
    color: glass.purple,
    marginBottom: glass.space.md,
    fontWeight: glass.fontWeight.semibold,
  },
  roomModalTeacher: {
    marginVertical: glass.space.md,
  },
  roomModalDesc: {
    fontSize: glass.fontSize.md,
    color: glass.textMuted,
    lineHeight: glass.lineHeight.relaxed * glass.fontSize.md,
    marginBottom: glass.space.md,
  },
  roomModalCapacity: {
    fontSize: glass.fontSize.sm,
    color: glass.textDim,
    marginBottom: glass.space.xl,
  },
  roomModalActions: {
    gap: glass.space.sm,
  },
  roomModal360Btn: {
    width: '100%',
  },
  roomModalDismiss: {
    width: '100%',
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: '600',
    color: glass.purple,
  },
  // Scene Search Suggestions & Carousel
  sceneSuggestionsBox: {
    marginTop: 8,
    marginBottom: 12,
    backgroundColor: glass.bgCard,
    borderRadius: glass.radius.lg,
    borderWidth: 1,
    borderColor: glass.borderPurple,
    overflow: 'hidden',
    ...glass.cardShadow,
  },
  sceneSuggestionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: glass.bgLayer,
    borderBottomWidth: 1,
    borderBottomColor: glass.borderSubtle,
  },
  sceneSuggestionsTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: glass.purple,
  },
  sceneSuggestionsHide: {
    fontSize: 12,
    fontWeight: '700',
    color: glass.textMuted,
  },
  typingChipsRow: {
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: glass.borderSubtle,
  },
  typingChip: {
    backgroundColor: glass.purpleDim,
    borderWidth: 1,
    borderColor: glass.borderPurple,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  typingChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: glass.purple,
  },
  sceneSuggestionsEmpty: {
    padding: 14,
    fontSize: 12,
    color: glass.textMuted,
    textAlign: 'center',
  },
  sceneSuggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: glass.borderSubtle,
  },
  sceneSuggestionThumb: {
    width: 50,
    height: 36,
    borderRadius: 8,
    backgroundColor: glass.bgLayer,
  },
  sceneSuggestionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: glass.text,
  },
  sceneSuggestionSub: {
    fontSize: 11,
    color: glass.textMuted,
    marginTop: 1,
  },
  sceneSuggestionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: glass.purpleDim,
    borderWidth: 1,
    borderColor: glass.borderPurple,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sceneSuggestionPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: glass.purple,
  },
  quickScenesRow: {
    gap: 10,
    paddingRight: 16,
  },
  quickSceneCard: {
    width: 152,
    borderRadius: glass.radius.lg,
    backgroundColor: glass.bgCard,
    borderWidth: 1,
    borderColor: glass.border,
    overflow: 'hidden',
    ...glass.cardShadow,
  },
  quickSceneThumb: {
    width: '100%',
    height: 76,
    backgroundColor: glass.bgLayer,
  },
  quickSceneBody: {
    padding: 8,
  },
  quickSceneTag: {
    fontSize: 10,
    fontWeight: '800',
    color: glass.purple,
    marginBottom: 2,
  },
  quickSceneTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: glass.text,
  },
});