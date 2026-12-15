import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    Modal,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
    Platform,
    Alert,
} from 'react-native';

import {
    loadSchedulePrefsForStudent,
    SchedulePrefs,
} from '@/components/schedule-onboarding-wizard';
import { Spatial360Viewer } from '@/components/spatial-360-viewer';
import { AcademicCalendarModal } from '@/components/academic-calendar-view';
import { CampusContactsModal } from '@/components/campus-contacts-modal';
import { CourseCatalogModal } from '@/components/course-catalog-modal';
import { LostFoundModal } from '@/components/lost-found-modal';
import {
    GlassAvatar,
    GlassBadge,
    GlassButton,
    GlassCard,
    GlassView
} from '@/components/ui/glass-components';
import { GlassTheme } from '@/constants/glass-theme';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { DataService, formatCleanDisplayName } from '@/services/data-service';
import { SEED_360_LOCATIONS } from '@/services/seed-data';
import {
    getTodayLiveSchedule,
    TIMETABLE_BRANCHES,
    TimetableEntry,
} from '@/services/timetable-data';
import { Campus360Location, Notice, Order, TimetableSlot } from '@/types';

// ─── Live Dot (zero-overhead static indicator for smooth mobile scrolling) ─────
function PulseDotHome({ color }: { color: string }) {
  return (
    <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{
        position: 'absolute', width: 10, height: 10, borderRadius: 5,
        backgroundColor: color, opacity: 0.25,
      }} />
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
    </View>
  );
}

// ─── Quick Action Pill ───────────────────────────────────────────────────────
function QuickActionPill({ icon, label, subLabel, onPress, color, styles }: {
  icon: React.ReactNode;
  label: string;
  subLabel: string;
  onPress: () => void;
  color: string;
  styles: ReturnType<typeof createStyles>;
}) {
  const { glass } = useAppTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionPill,
        pressed && { opacity: 0.9, transform: [{ scale: 0.96 }] },
        { borderColor: `${color}40` },
      ]}
      onPress={onPress}
    >
      <View style={[styles.actionIconBox, { backgroundColor: `${color}20` }]}>
        {icon}
      </View>
      <Text style={styles.actionPillBold}>{label}</Text>
      <Text style={[styles.actionPillMuted, { color: glass.textMuted }]}>{subLabel}</Text>
    </Pressable>
  );
}

export default function StudentHomeScreen() {
  const router = useRouter();
  const { profile, college, user } = useAuth();
  const displayName = formatCleanDisplayName(profile?.name, profile?.email, user?.displayName);
  const { glass } = useAppTheme();
  const styles = useMemo(() => createStyles(glass), [glass]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const [active360Modal, setActive360Modal] = useState<Campus360Location | null>(null);
  const [schedulePrefs, setSchedulePrefs] = useState<SchedulePrefs | null>(null);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [showLostFoundModal, setShowLostFoundModal] = useState(false);
  const [now, setNow] = useState(new Date());

  // Refresh clock every 60s
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Load schedule prefs, or infer from the student's PRN / roll number if available
  useEffect(() => {
    const hydrateSchedulePrefs = async () => {
      const prnCandidate = profile?.registrationId || profile?.rollNumber || profile?.studentId || '';
      const resolved = await loadSchedulePrefsForStudent(prnCandidate);
      if (resolved) setSchedulePrefs(resolved);
    };

    hydrateSchedulePrefs();
  }, [profile]);

  const loadDashboardData = async () => {
    if (!college) return;
    try {
      const ords = await DataService.getOrders(college.id, profile?.uid);
      setOrders(ords);

      const tt = await DataService.getTimetable(
        college.id,
        profile?.department || 'Information Technology',
        profile?.year || '3rd Year',
        profile?.division || 'Div A',
        1 // Monday
      );
      setTimetable(tt);

      const nots = await DataService.getNotices(college.id);
      setNotices(nots);
    } catch (e) {
      console.error('Error loading dashboard data:', e);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [college, profile]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  // Live schedule data from new timetable system
  const liveSchedule = schedulePrefs
    ? getTodayLiveSchedule(schedulePrefs.branchId, schedulePrefs.divisionId, schedulePrefs.batchId)
    : null;

  const liveClass: TimetableEntry | null = liveSchedule?.ongoing || liveSchedule?.upcoming[0] || null;
  const isOngoing = !!liveSchedule?.ongoing;

  // Branch color for accents
  const branch = schedulePrefs
    ? TIMETABLE_BRANCHES.find((b) => b.branchId === schedulePrefs.branchId)
    : null;
  const branchColor = branch?.color || glass.purpleBright;

  // Fallback next class from old timetable
  const nextClass = timetable[0] || {
    subject: 'Database Management Systems',
    room: 'IT-204',
    facultyName: 'Prof. Sneha Deshmukh',
    startTime: '09:00 AM',
    endTime: '10:00 AM',
  };

  // Active order to track (latest order that is neither completed nor cancelled)
  const activeOrder = orders.find(
    (o) => o.orderStatus !== 'completed' && o.orderStatus !== 'cancelled'
  );

  const getStepState = (currentStatus: string, stepName: string) => {
    const sequence = ['placed', 'accepted', 'preparing', 'ready', 'completed'];
    const currentIndex = sequence.indexOf(currentStatus);
    const stepIndex = sequence.indexOf(stepName);
    return currentIndex >= stepIndex;
  };

  const handleCancelOrder = (orderId: string) => {
    const doCancel = async () => {
      try {
        await DataService.cancelOrder(orderId, 'Cancelled by student (mistaken order)', profile?.uid);
        await loadDashboardData();
        if (Platform.OS === 'web') {
          alert('Order was cancelled successfully.');
        } else {
          Alert.alert('Order Cancelled', 'Your order has been cancelled.');
        }
      } catch (err: any) {
        alert(err.message || 'Could not cancel order');
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to cancel this order? If you ordered mistakenly, this will immediately cancel it.')) {
        doCancel();
      }
    } else {
      Alert.alert(
        'Cancel Order',
        'Are you sure you want to cancel this order? If you ordered mistakenly, this will immediately cancel it.',
        [
          { text: 'Keep Order', style: 'cancel' },
          { text: 'Yes, Cancel Order', style: 'destructive', onPress: doCancel },
        ]
      );
    }
  };

  const open360Spot = (spotId?: string) => {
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
      SEED_360_LOCATIONS.find((l) => l.id === spotId) ||
      SEED_360_LOCATIONS[0] ||
      defaultSpot;

    setActive360Modal(target);
  };

  return (
    <View style={styles.safeContainer}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={glass.purpleBright}
          />
        }
      >
        {/* TOP HEADER */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.collegeTag}>
              {college?.shortName ? college.shortName.toUpperCase() : 'JSPM TATHAWADE'} • PUNE
            </Text>
            <Text style={styles.greetingTitle}>
              Hey, {displayName.split(' ')[0] || 'Student'}
            </Text>
            <Text style={styles.dateSubtitle}>
              {new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())} · make it count
            </Text>
          </View>

          <Pressable
            style={[styles.avatarCircle, { borderColor: glass.purple }]}
            onPress={() => router.push('/(student)/profile' as any)}
          >
            <GlassAvatar initials={displayName.charAt(0).toUpperCase() || 'S'} size="md" ringColor={glass.purple} />
          </Pressable>
        </View>

        {/* ACTIVE ORDER TRACKER CARD (if exists) */}
        {activeOrder && (
          <GlassCard variant="elevated" style={[styles.orderTrackerCard, { marginTop: 0, marginBottom: 18 }]}>
            <View style={styles.orderHeaderRow}>
              <Text style={styles.orderNumberText}>{activeOrder.orderNumber}</Text>
              <GlassBadge
                variant={activeOrder.orderStatus === 'ready' ? 'teal' : 'purple'}
                size="md"
              >
                {activeOrder.orderStatus === 'ready' ? 'READY FOR PICKUP' : activeOrder.orderStatus.toUpperCase()}
              </GlassBadge>
            </View>

            <Text style={styles.orderItemsSummary}>
              {activeOrder.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}
            </Text>

            {/* Stepped Progress */}
            <View style={styles.stepperContainer}>
              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    getStepState(activeOrder.orderStatus, 'placed') && styles.stepCircleActive,
                  ]}
                >
                  {getStepState(activeOrder.orderStatus, 'placed') ? (
                    <Ionicons name="checkmark" size={12} color={glass.bg} />
                  ) : (
                    <View style={styles.stepDot} />
                  )}
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    getStepState(activeOrder.orderStatus, 'placed') && styles.stepLabelActive,
                  ]}
                >
                  Placed
                </Text>
              </View>

              <View
                style={[
                  styles.stepLine,
                  getStepState(activeOrder.orderStatus, 'accepted') && styles.stepLineActive,
                ]}
              />

              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    getStepState(activeOrder.orderStatus, 'accepted') && styles.stepCircleActive,
                  ]}
                >
                  <View
                    style={[
                      styles.stepDot,
                      getStepState(activeOrder.orderStatus, 'accepted') && styles.stepDotActive,
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    getStepState(activeOrder.orderStatus, 'accepted') && styles.stepLabelActive,
                  ]}
                >
                  Accepted
                </Text>
              </View>

              <View
                style={[
                  styles.stepLine,
                  getStepState(activeOrder.orderStatus, 'preparing') && styles.stepLineActive,
                ]}
              />

              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    getStepState(activeOrder.orderStatus, 'preparing') && styles.stepCircleActive,
                  ]}
                >
                  <View
                    style={[
                      styles.stepDot,
                      getStepState(activeOrder.orderStatus, 'preparing') && styles.stepDotActive,
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    getStepState(activeOrder.orderStatus, 'preparing') && styles.stepLabelActive,
                  ]}
                >
                  Making
                </Text>
              </View>

              <View
                style={[
                  styles.stepLine,
                  getStepState(activeOrder.orderStatus, 'ready') && styles.stepLineActive,
                ]}
              />

              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    getStepState(activeOrder.orderStatus, 'ready') && styles.stepCircleActive,
                  ]}
                >
                  <View
                    style={[
                      styles.stepDot,
                      getStepState(activeOrder.orderStatus, 'ready') && styles.stepDotActive,
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    getStepState(activeOrder.orderStatus, 'ready') && styles.stepLabelActive,
                  ]}
                >
                  Ready
                </Text>
              </View>
            </View>

            {/* Subtext and Pickup OTP */}
            <View style={styles.orderFooterRow}>
              <Text style={styles.orderFooterSubtext}>
                Cash At Pickup · Pay at Counter
              </Text>

              {activeOrder.pickupOtp && (
                <View style={styles.otpBox}>
                  <Text style={styles.otpLabel}>PICKUP OTP</Text>
                  <Text style={styles.otpCode}>{activeOrder.pickupOtp}</Text>
                </View>
              )}
            </View>

            {/* Cancel option for mistakenly placed orders */}
            {(activeOrder.orderStatus === 'placed' || activeOrder.orderStatus === 'accepted') && (
              <View style={styles.cancelOrderContainer}>
                <Pressable
                  style={({ pressed }) => [
                    styles.cancelOrderBtn,
                    pressed && { opacity: 0.75, transform: [{ scale: 0.98 }] },
                  ]}
                  onPress={() => handleCancelOrder(activeOrder.id)}
                >
                  <Ionicons name="close-circle-outline" size={15} color="#FF6B6B" />
                  <Text style={styles.cancelOrderText}>Cancel order (ordered mistakenly?)</Text>
                </Pressable>
              </View>
            )}
          </GlassCard>
        )}

        {/* ── RSCOE PULSE CAMPUS HUB ── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Campus Hub</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
        >
          <QuickActionPill
            icon={<Ionicons name="calendar" size={22} color={glass.purple} />}
            label="Almanac"
            subLabel="Exams & Dates"
            color={glass.purple}
            onPress={() => setShowCalendarModal(true)}
            styles={styles}
          />

          <QuickActionPill
            icon={<Ionicons name="call" size={22} color={glass.tealBright} />}
            label="Contacts"
            subLabel="Helplines & TPO"
            color={glass.tealBright}
            onPress={() => setShowContactsModal(true)}
            styles={styles}
          />

          <QuickActionPill
            icon={<Ionicons name="book" size={22} color={glass.gold} />}
            label="Syllabus"
            subLabel="Course Codes"
            color={glass.gold}
            onPress={() => setShowCatalogModal(true)}
            styles={styles}
          />

          <QuickActionPill
            icon={<Ionicons name="search" size={22} color={glass.purplePink} />}
            label="Lost & Found"
            subLabel="Campus Board"
            color={glass.purplePink}
            onPress={() => setShowLostFoundModal(true)}
            styles={styles}
          />
        </ScrollView>

        {/* LIVE CLASS SECTION */}
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {isOngoing && <PulseDotHome color={branchColor} />}
            <Text style={styles.sectionTitle}>
              {liveClass ? (isOngoing ? 'Happening now' : 'Next up') : 'No classes'}
            </Text>
          </View>
          <Pressable onPress={() => router.push('/(student)/schedule' as any)}>
            <Text style={styles.sectionLink}>Full schedule</Text>
          </Pressable>
        </View>

        {liveClass ? (
          <GlassCard variant={isOngoing ? 'hero' : 'elevated'} style={styles.nextUpCard}>
            <View style={styles.nextUpTopRow}>
              <View style={[styles.timePill, isOngoing && { backgroundColor: `${branchColor}20`, borderColor: `${branchColor}40` }]}>
                <Text style={[styles.timePillText, isOngoing && { color: branchColor }]}>
                  {isOngoing ? '🔴 LIVE NOW' : '⏱ COMING UP'} · {liveClass.startTime}
                </Text>
              </View>
              <Pressable onPress={() => router.push('/(student)/schedule' as any)}>
                <Ionicons name="arrow-forward-circle" size={22} color={isOngoing ? branchColor : glass.textMuted} />
              </Pressable>
            </View>

            <Text style={styles.classSubject}>{liveClass.subject}</Text>
            {liveClass.subjectCode && (
              <Text style={{ fontSize: 11, color: glass.textDim, fontWeight: '700', marginBottom: 8 }}>
                {liveClass.subjectCode}
              </Text>
            )}

            <View style={styles.classDetailsRow}>
              {liveClass.room && liveClass.room !== '-' ? (
                <View style={styles.detailItem}>
                  <Ionicons name="location-outline" size={15} color={isOngoing ? branchColor : glass.purple} />
                  <Text style={styles.detailText}>{liveClass.room}</Text>
                </View>
              ) : null}
              {liveClass.teacher && liveClass.teacher !== '-' ? (
                <View style={styles.detailItem}>
                  <Ionicons name="person-outline" size={15} color={isOngoing ? branchColor : glass.purple} />
                  <Text style={styles.detailText}>{liveClass.teacher}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.classDetailsRow}>
              <View style={styles.detailItem}>
                <Ionicons name="time-outline" size={15} color={glass.textMuted} />
                <Text style={[styles.detailText, { color: glass.textMuted }]}>
                  {liveClass.startTime} – {liveClass.endTime}
                </Text>
              </View>
              {liveClass.type === 'lab' && (
                <GlassBadge variant="teal" size="sm">🧪 LAB</GlassBadge>
              )}
            </View>

            <View style={styles.nextUpActionsRow}>
              {liveClass.room && liveClass.room !== '-' ? (
                <GlassButton
                  variant="primary"
                  size="md"
                  leftIcon={<Ionicons name="navigate" size={16} color="#FFFFFF" />}
                  onPress={() => open360Spot('loc_360_it204')}
                >
                  Navigate to {liveClass.room}
                </GlassButton>
              ) : null}

              <GlassButton
                variant={liveClass.room && liveClass.room !== '-' ? 'secondary' : 'primary'}
                size="md"
                leftIcon={<Ionicons name="scan-outline" size={16} color={liveClass.room && liveClass.room !== '-' ? glass.purple : '#FFFFFF'} />}
                onPress={() => open360Spot('loc_360_it204')}
                style={!liveClass.room || liveClass.room === '-' ? { flex: 1 } : undefined}
              >
                360°
              </GlassButton>
            </View>
          </GlassCard>
        ) : (
          <GlassCard variant="default" style={[styles.nextUpCard, { alignItems: 'center', paddingVertical: 32 }]}>
            <Text style={{ fontSize: 36, marginBottom: 10 }}>🎉</Text>
            <Text style={[styles.classSubject, { textAlign: 'center' }]}>All done for today!</Text>
            <Text style={{ fontSize: 13, color: glass.textMuted, marginTop: 4 }}>No more classes scheduled.</Text>
            <GlassButton
              variant="primary"
              size="md"
              leftIcon={<Ionicons name="calendar" size={16} color="#FFFFFF" />}
              onPress={() => router.push('/(student)/schedule' as any)}
              style={{ marginTop: 16, alignSelf: 'center' }}
            >
              View Full Schedule
            </GlassButton>
          </GlassCard>
        )}

        {/* UPCOMING CLASSES (next 2 after current) */}
        {liveSchedule && liveSchedule.upcoming.length > (isOngoing ? 0 : 1) && (
          <>
            <View style={[styles.sectionHeaderRow, { marginTop: 8 }]}>
              <Text style={styles.sectionTitle}>Coming up today</Text>
            </View>
            {(isOngoing ? liveSchedule.upcoming : liveSchedule.upcoming.slice(1)).slice(0, 3).map((cls) => (
              <GlassCard key={`${cls.time}-${cls.subject}`} variant="default" style={styles.upcomingCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.upcomingSubject}>{cls.subject}</Text>
                    <View style={{ flexDirection: 'row', gap: 14 }}>
                      {cls.room && cls.room !== '-' ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Ionicons name="location-outline" size={12} color={glass.purple} />
                          <Text style={styles.upcomingMeta}>{cls.room}</Text>
                        </View>
                      ) : null}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Ionicons name="time-outline" size={12} color={glass.purple} />
                        <Text style={styles.upcomingMeta}>{cls.startTime}</Text>
                      </View>
                    </View>
                  </View>
                  {cls.teacherShort ? <Text style={styles.upcomingTeacher}>{cls.teacherShort}</Text> : null}
                </View>
              </GlassCard>
            ))}
          </>
        )}



        {/* CAMPUS UPDATES */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Campus updates</Text>
          <Pressable onPress={() => {}}>
            <Text style={styles.sectionLink}>See all</Text>
          </Pressable>
        </View>

        <View style={styles.noticesList}>
          {notices.map((notice) => (
            <Pressable
              key={notice.id}
              style={styles.noticeCard}
              onPress={() => setSelectedNotice(notice)}
            >
              <View style={[styles.noticeIconBox, { backgroundColor: glass.purpleDim }]}>
                <Ionicons
                  name={notice.category === 'Event' ? 'calendar' : 'notifications'}
                  size={20}
                  color={glass.purple}
                />
              </View>

              <View style={styles.noticeContent}>
                <Text style={styles.noticeTitle}>{notice.title}</Text>
                <Text style={styles.noticeMeta}>
                  {notice.category} • {notice.timeAgo}
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={18} color={glass.textMuted} />
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* NOTICE DETAIL MODAL */}
      {selectedNotice && (
        <Modal
          visible={!!selectedNotice}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedNotice(null)}
        >
          <View style={styles.modalOverlay}>
            <GlassView variant="modal" style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <GlassBadge variant="purple" size="sm">{selectedNotice.category}</GlassBadge>
                <Pressable onPress={() => setSelectedNotice(null)}>
                  <Ionicons name="close-circle" size={26} color={glass.textMuted} />
                </Pressable>
              </View>

              <Text style={styles.modalTitle}>{selectedNotice.title}</Text>
              <Text style={styles.modalDate}>
                {selectedNotice.date} • {selectedNotice.venue || 'Campus Wide'}
              </Text>
              <Text style={styles.modalBody}>{selectedNotice.content}</Text>

              <GlassButton
                variant="primary"
                size="md"
                onPress={() => setSelectedNotice(null)}
                style={styles.modalDismissBtn}
              >
                Close Update
              </GlassButton>
            </GlassView>
          </View>
        </Modal>
      )}

      {/* 360 EXPERIENCE MODAL */}
      <Spatial360Viewer
        visible={!!active360Modal}
        location={active360Modal}
        allLocations={SEED_360_LOCATIONS}
        onClose={() => setActive360Modal(null)}
      />

      {/* ACADEMIC CALENDAR & HOLIDAYS MODAL */}
      <AcademicCalendarModal
        visible={showCalendarModal}
        onClose={() => setShowCalendarModal(false)}
      />

      {/* CAMPUS CONTACTS MODAL */}
      <CampusContactsModal
        visible={showContactsModal}
        onClose={() => setShowContactsModal(false)}
      />

      {/* COURSE CATALOG MODAL */}
      <CourseCatalogModal
        visible={showCatalogModal}
        onClose={() => setShowCatalogModal(false)}
      />

      {/* LOST & FOUND MODAL */}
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
    paddingBottom: 40,
    maxWidth: glass.maxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: glass.space.lg,
  },
  headerLeft: {
    flex: 1,
  },
  collegeTag: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 1.2,
    marginBottom: 6,
  },
  greetingTitle: {
    fontSize: glass.fontSize.display,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    letterSpacing: -0.5,
  },
  dateSubtitle: {
    fontSize: glass.fontSize.md,
    color: glass.textMuted,
    marginTop: 4,
    fontWeight: glass.fontWeight.medium,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: glass.purpleDim,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: glass.borderPurple,
  },
  academicCard: {
    borderRadius: glass.radius.xl,
    paddingVertical: 18,
    paddingHorizontal: glass.space.md,
    borderWidth: 1,
    borderColor: glass.borderPurple,
    marginBottom: glass.space.lg,
  },
  academicCollegeName: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: 6,
  },
  academicMeta: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.semibold,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: glass.space.sm,
    marginBottom: glass.space.xl,
  },
  actionPill: {
    flex: 1,
    borderRadius: glass.radius.xl,
    paddingVertical: glass.space.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: glass.border,
    backgroundColor: glass.bgCard,
    gap: glass.space.xs,
  },
  actionIconBox: {
    width: 44,
    height: 44,
    borderRadius: glass.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillBold: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginTop: 4,
  },
  actionPillMuted: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.medium,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.md,
  },
  sectionTitle: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  sectionLink: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.bold,
    color: glass.purple,
  },
  nextUpCard: {
    borderRadius: glass.radius.xl,
    padding: glass.space.md,
    borderWidth: 1,
    borderColor: glass.borderPurple,
    marginBottom: glass.space.lg,
  },
  nextUpTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.md,
  },
  timePill: {
    borderRadius: glass.radius.pill,
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.xs,
    borderWidth: 1,
    borderColor: glass.borderPurple,
    backgroundColor: glass.purpleDim,
  },
  timePillText: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 0.5,
  },
  classSubject: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.sm,
  },
  classDetailsRow: {
    flexDirection: 'row',
    gap: glass.space.md,
    marginBottom: glass.space.md,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
  },
  detailText: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    fontWeight: glass.fontWeight.semibold,
  },
  nextUpActionsRow: {
    flexDirection: 'row',
    gap: glass.space.sm,
  },
  upcomingCard: {
    paddingVertical: 14,
    marginBottom: glass.space.md,
    borderColor: glass.borderSubtle,
  },
  upcomingSubject: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: 4,
  },
  upcomingMeta: {
    fontSize: glass.fontSize.xs,
    color: glass.textMuted,
    fontWeight: glass.fontWeight.semibold,
  },
  upcomingTeacher: {
    fontSize: glass.fontSize.xs,
    color: glass.purple,
    fontWeight: glass.fontWeight.extrabold,
  },
  orderTrackerCard: {
    borderRadius: glass.radius.xl,
    padding: glass.space.md,
    borderWidth: 1,
    borderColor: glass.border,
    marginBottom: glass.space.xl,
  },
  orderHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.sm,
  },
  orderNumberText: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  orderItemsSummary: {
    fontSize: glass.fontSize.md,
    color: glass.textMuted,
    marginBottom: glass.space.md,
    fontWeight: glass.fontWeight.medium,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: glass.space.md,
    paddingHorizontal: glass.space.xs,
  },
  stepItem: {
    alignItems: 'center',
    gap: glass.space.xs,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: glass.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: glass.border,
  },
  stepCircleActive: {
    backgroundColor: glass.purple,
    borderColor: glass.purple,
  },
  stepDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: glass.textDim,
  },
  stepDotActive: {
    backgroundColor: glass.bg,
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: glass.border,
    marginHorizontal: glass.space.xs,
    marginBottom: 18,
  },
  stepLineActive: {
    backgroundColor: glass.purple,
  },
  stepLabel: {
    fontSize: glass.fontSize.xs,
    color: glass.textDim,
    fontWeight: glass.fontWeight.semibold,
  },
  stepLabelActive: {
    color: glass.purple,
    fontWeight: glass.fontWeight.bold,
  },
  orderFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: glass.borderSubtle,
    paddingTop: glass.space.md,
  },
  orderFooterSubtext: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    fontWeight: glass.fontWeight.medium,
  },
  otpBox: {
    backgroundColor: glass.bgElevated,
    borderRadius: glass.radius.md,
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.xs,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: glass.purple,
  },
  otpLabel: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 0.5,
  },
  otpCode: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    letterSpacing: 2,
  },
  noticesList: {
    gap: glass.space.md,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: glass.bgCard,
    borderRadius: glass.radius.lg,
    padding: glass.space.md,
    gap: glass.space.md,
    borderWidth: 1,
    borderColor: glass.border,
  },
  noticeIconBox: {
    width: 44,
    height: 44,
    borderRadius: glass.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeContent: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.bold,
    color: glass.text,
    marginBottom: glass.space.xs,
  },
  noticeMeta: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    fontWeight: glass.fontWeight.medium,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: glass.bgModal,
    justifyContent: 'center',
    alignItems: 'center',
    padding: glass.space.md,
  },
  modalCard: {
    borderRadius: glass.radius.xxl,
    padding: glass.space.lg,
    width: '100%',
    maxWidth: 440,
    borderWidth: 1,
    borderColor: glass.borderStrong,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.md,
  },
  modalTitle: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.sm,
  },
  modalDate: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginBottom: glass.space.md,
  },
  modalBody: {
    fontSize: glass.fontSize.md,
    color: glass.textMuted,
    lineHeight: glass.lineHeight.relaxed * glass.fontSize.md,
    marginBottom: glass.space.lg,
  },
  modalDismissBtn: {
    marginTop: glass.space.sm,
  },
  panoramaContainer: {
    flex: 1,
    backgroundColor: glass.bg,
  },
  cancelOrderContainer: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: glass.border,
    alignItems: 'center',
  },
  cancelOrderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: glass.dangerDim,
    borderWidth: 1,
    borderColor: glass.dangerBorder,
  },
  cancelOrderText: {
    fontSize: 12,
    fontWeight: '600',
    color: glass.danger,
  },
});