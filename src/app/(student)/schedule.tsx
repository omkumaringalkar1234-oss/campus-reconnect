import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    Easing,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View
} from 'react-native';

import {
    ScheduleOnboardingWizard,
    SchedulePrefs,
    loadSchedulePrefsForStudent,
} from '@/components/schedule-onboarding-wizard';
import { Spatial360Viewer } from '@/components/spatial-360-viewer';
import {
    GlassBadge,
    GlassButton,
    GlassCard,
    GlassSectionHeader,
    GlassView,
} from '@/components/ui/glass-components';
import { GlassTheme } from '@/constants/glass-theme';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { SEED_360_LOCATIONS } from '@/services/seed-data';
import {
    TIMETABLE_BRANCHES,
    TimetableEntry,
    getDivisionSchedule,
    getSlotStatus,
} from '@/services/timetable-data';
import { Campus360Location } from '@/types';

const { width: SCREEN_W } = Dimensions.get('window');

// ─── Static subtle radial tint background ────────────────────────────────────
function GlassOrb({
  color,
  size,
  x,
  y,
}: {
  color: string;
  size: number;
  x: number;
  y: number;
  dur?: number;
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: 0.08,
        left: x,
        top: y,
      }}
    />
  );
}

// ─── Live Indicator Dot (static lightweight badge for smooth mobile scroll) ──
function PulseDot({ color }: { color: string }) {
  return (
    <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          width: 11,
          height: 11,
          borderRadius: 6,
          backgroundColor: color,
          opacity: 0.24,
        }}
      />
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
    </View>
  );
}

// ─── Type Badge ───────────────────────────────────────────────────────────────
function getTypeMeta(glass: GlassTheme): Record<string, { label: string; icon: string; color: string; bg: string }> {
  return {
    lecture: { label: 'Lecture', icon: '📖', color: glass.purple, bg: glass.purpleDim },
    lab: { label: 'Lab', icon: '🧪', color: glass.teal, bg: glass.tealDim },
    tutorial: { label: 'Tutorial', icon: '✏️', color: glass.gold, bg: glass.goldDim },
    break: { label: 'Break', icon: '☕', color: glass.textDim, bg: 'rgba(156,163,175,0.1)' },
    doubt: { label: 'Doubt Session', icon: '🙋', color: glass.gold, bg: glass.goldDim },
  };
}

function TypeBadge({ type }: { type: string }) {
  const { glass } = useAppTheme();
  const meta = getTypeMeta(glass);
  const m = meta[type] || meta.lecture;
  const variant = type === 'lab' ? 'teal' : type === 'tutorial' ? 'gold' : type === 'doubt' ? 'gold' : type === 'break' ? 'info' : 'purple';
  return (
    <GlassBadge variant={variant} size="sm" style={{ backgroundColor: m.bg, borderColor: `${m.color}40` }}>
      {`${m.icon} ${m.label}`}
    </GlassBadge>
  );
}

// ─── Glass Slot Card ──────────────────────────────────────────────────────────
interface SlotCardProps {
  slot: TimetableEntry;
  status: 'ongoing' | 'upcoming' | 'ended';
  branchColor: string;
  onNavigate?: () => void;
  index: number;
  styles: ReturnType<typeof createStyles>;
}

function SlotCard({ slot, status, branchColor, onNavigate, styles }: SlotCardProps) {
  const { glass } = useAppTheme();

  const isOngoing = status === 'ongoing';
  const isEnded = status === 'ended';

  const cardBg = isOngoing
    ? `${branchColor}14`
    : isEnded
    ? glass.bgLayer
    : glass.bgCard;
  const borderColor = isOngoing
    ? `${branchColor}70`
    : isEnded
    ? glass.borderSubtle
    : glass.borderPurple;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: cardBg,
          borderColor,
        },
      ]}
    >
      {/* Top row: time + badges */}
      <View style={styles.topRow}>
        <View style={styles.timeChip}>
          <Ionicons name="time-outline" size={12} color={isOngoing ? branchColor : glass.purple} />
          <Text style={[styles.timeText, isOngoing && { color: branchColor }]}>
            {slot.startTime} – {slot.endTime}
          </Text>
        </View>
        <View style={styles.badgeGroup}>
          <TypeBadge type={slot.type} />
          {isOngoing && (
            <View style={[styles.statusPill, { backgroundColor: `${branchColor}20`, borderColor: `${branchColor}40` }]}>
              <PulseDot color={branchColor} />
              <Text style={[styles.statusText, { color: branchColor }]}>LIVE</Text>
            </View>
          )}
          {isEnded && (
            <View style={styles.endedPill}>
              <Text style={styles.endedText}>✓ DONE</Text>
            </View>
          )}
        </View>
      </View>

      {/* Subject name */}
      <Text style={[styles.subject, { opacity: isEnded ? 0.4 : 1 }]} numberOfLines={2}>
        {slot.subject}
      </Text>
      {Boolean(slot.subjectCode) ? (
        <Text style={[styles.subjectCode, { opacity: isEnded ? 0.3 : 0.5 }]}>{slot.subjectCode}</Text>
      ) : null}

      {/* Glass divider */}
      <View style={styles.divider} />

      {/* Meta chips: room + teacher */}
      {(Boolean(slot.room && slot.room !== '-') || Boolean(slot.teacher && slot.teacher !== '-')) && (
        <View style={styles.metaRow}>
          {slot.room && slot.room !== '-' ? (
            <GlassView variant="subtle" style={styles.metaChip}>
              <Ionicons name="location" size={13} color={isOngoing ? branchColor : glass.purple} />
              <Text style={[styles.metaText, { opacity: isEnded ? 0.4 : 1 }]}>{slot.room}</Text>
            </GlassView>
          ) : null}
          {slot.teacher && slot.teacher !== '-' ? (
            <GlassView variant="subtle" style={styles.metaChip}>
              <Ionicons name="person" size={13} color={isOngoing ? branchColor : glass.purple} />
              <Text style={[styles.metaText, { opacity: isEnded ? 0.4 : 1 }]}>{slot.teacher}</Text>
            </GlassView>
          ) : null}
        </View>
      )}

      {/* Navigate button for active/upcoming */}
      {!isEnded && Boolean(onNavigate) && Boolean(slot.room && slot.room !== '-') ? (
        <GlassButton
          variant={isOngoing ? 'primary' : 'secondary'}
          size="md"
          leftIcon={<Ionicons name="navigate" size={14} color={isOngoing ? '#FFFFFF' : glass.purple} />}
          onPress={onNavigate}
          style={styles.navBtn}
        >
          Navigate to {slot.room}
        </GlassButton>
      ) : null}
    </View>
  );
}

// ─── Glass Prefs Chip ─────────────────────────────────────────────────────────
interface PrefsChipProps {
  prefs: SchedulePrefs;
  branchColor: string;
  branchEmoji: string;
  branchCode: string;
  onPress: () => void;
}

function PrefsChip({ prefs, branchColor, branchEmoji, branchCode, onPress, styles }: PrefsChipProps & { styles: ReturnType<typeof createStyles> }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.prefsChip,
        { borderColor: `${branchColor}40`, backgroundColor: `${branchColor}10` },
        pressed && { opacity: 0.75 },
      ]}
      onPress={onPress}
    >
      <Text style={styles.prefsEmoji}>{branchEmoji}</Text>
      <Text style={[styles.prefsLabel, { color: branchColor }]}>
        {branchCode} · Div {prefs.divisionId} · {prefs.batchLabel}
      </Text>
      <View style={[styles.prefsEditDot, { backgroundColor: `${branchColor}30` }]}>
        <Ionicons name="pencil" size={10} color={branchColor} />
      </View>
    </Pressable>
  );
}

// ─── Day Pill ─────────────────────────────────────────────────────────────────
interface DayPillProps {
  label: string;
  isSelected: boolean;
  isToday: boolean;
  color: string;
  onPress: () => void;
}

function DayPill({ label, isSelected, isToday, color, onPress, styles }: DayPillProps & { styles: ReturnType<typeof createStyles> }) {
  const { glass } = useAppTheme();
  const anim = useRef(new Animated.Value(isSelected ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: isSelected ? 1 : 0, duration: 200, useNativeDriver: false }).start();
  }, [isSelected]);

  return (
    <Pressable onPress={onPress}>
      <Animated.View
        style={[
          styles.dayPill,
          {
            backgroundColor: anim.interpolate({ inputRange: [0, 1], outputRange: [glass.bgCard, color] }),
            borderColor: anim.interpolate({ inputRange: [0, 1], outputRange: [glass.borderPurple, color] }),
          },
        ]}
      >
        <Text style={[styles.dayLabel, isSelected && styles.daySelectedLabel]}>{label}</Text>
        {isToday && !isSelected && <View style={styles.dayTodayDot} />}
      </Animated.View>
    </Pressable>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, count, styles }: { title: string; count?: number; styles: ReturnType<typeof createStyles> }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {count !== undefined ? (
        <GlassBadge variant="purple" size="sm">{count}</GlassBadge>
      ) : null}
    </View>
  );
}

// ─── Main Schedule Screen ─────────────────────────────────────────────────────
export default function ScheduleScreen() {
  const { profile } = useAuth();
  const { glass } = useAppTheme();
  const styles = useMemo(() => createStyles(glass), [glass]);
  const [prefs, setPrefs] = useState<SchedulePrefs | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [viewMode, setViewMode] = useState<'today' | 'week'>('today');
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const d = new Date().getDay();
    return d === 0 ? 1 : d;
  });
  const [now, setNow] = useState(new Date());
  const [active360Modal, setActive360Modal] = useState<Campus360Location | null>(null);
  const headerFade = useRef(new Animated.Value(0)).current;

  // Tick every 30s
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Header entrance
  useEffect(() => {
    Animated.timing(headerFade, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  // Resolve from the student's PRN first so stale preferences cannot select another section.
  useEffect(() => {
    let cancelled = false;
    const loadPrefs = async () => {
      const prnCandidate = profile?.registrationId || profile?.rollNumber || profile?.studentId || '';
      const saved = await loadSchedulePrefsForStudent(prnCandidate);
      if (cancelled) return;
      if (saved) setPrefs(saved);
      else setShowOnboarding(true);
    };
    loadPrefs();
    return () => { cancelled = true; };
  }, [profile]);

  const handleOnboardingComplete = (newPrefs: SchedulePrefs) => {
    setPrefs(newPrefs);
    setShowOnboarding(false);
  };

  const branch = prefs ? TIMETABLE_BRANCHES.find((b) => b.branchId === prefs.branchId) : null;
  const branchColor = branch?.color || glass.purpleBright;

  const weekSchedule = prefs
    ? getDivisionSchedule(prefs.branchId, prefs.divisionId, prefs.batchId) || []
    : [];

  const todayNum = now.getDay();
  const displayDayNum = viewMode === 'today' ? todayNum : selectedDay;
  const displayDay = weekSchedule.find((d) => d.dayNum === displayDayNum);
  const displaySlots = displayDay?.slots.filter((s) => s.type !== 'break') || [];

  const days = [
    { num: 1, label: 'Mon' },
    { num: 2, label: 'Tue' },
    { num: 3, label: 'Wed' },
    { num: 4, label: 'Thu' },
    { num: 5, label: 'Fri' },
    { num: 6, label: 'Sat' },
  ];

  const open360 = () => {
    if (SEED_360_LOCATIONS[0]) setActive360Modal(SEED_360_LOCATIONS[0]);
  };

  // Today slot stats
  const todaySlots = weekSchedule.find((d) => d.dayNum === todayNum)?.slots.filter((s) => s.type !== 'break') || [];
  const ongoingCount = todaySlots.filter((s) => getSlotStatus(s, now) === 'ongoing').length;
  const upcomingCount = todaySlots.filter((s) => getSlotStatus(s, now) === 'upcoming').length;
  const endedCount = todaySlots.filter((s) => getSlotStatus(s, now) === 'ended').length;

  return (
    <View style={styles.root}>
      {/* Background ambient orbs */}
      <GlassOrb color={glass.purpleBright} size={320} x={-80} y={-40} dur={5000} />
      <GlassOrb color={branchColor} size={260} x={SCREEN_W - 160} y={220} dur={6200} />
      <GlassOrb color={glass.info} size={200} x={60} y={560} dur={4800} />

      {/* Onboarding Wizard */}
      <ScheduleOnboardingWizard
        visible={showOnboarding}
        onComplete={handleOnboardingComplete}
        onClose={() => setShowOnboarding(false)}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── HEADER ─────────────────────────────────────────────────────── */}
        <Animated.View style={[styles.header, { opacity: headerFade }]}>
          <Text style={styles.brandTag}>CAMPUS CONNECT · TIMETABLE</Text>
          <Text style={styles.heading}>Class Schedule</Text>

          {prefs && branch && (
            <PrefsChip
              prefs={prefs}
              branchColor={branchColor}
              branchEmoji={branch.emoji}
              branchCode={branch.branchCode}
              onPress={() => setShowOnboarding(true)}
              styles={styles}
            />
          )}
        </Animated.View>

        {/* ── STATS ROW ───────────────────────────────────────────────────── */}
        {prefs && viewMode === 'today' && (
          <View style={styles.statsRow}>
            {[
              { label: 'Done', value: endedCount, color: glass.textDim },
              { label: 'Live', value: ongoingCount, color: branchColor },
              { label: 'Upcoming', value: upcomingCount, color: glass.purple },
            ].map((stat) => (
              <GlassCard key={stat.label} variant="default" style={[styles.statCard, { borderColor: `${stat.color}25` }]}>
                <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </GlassCard>
            ))}
          </View>
        )}

        {/* ── VIEW TOGGLE ─────────────────────────────────────────────────── */}
        <View style={styles.toggleGlass}>
          {(['today', 'week'] as const).map((mode) => (
            <Pressable
              key={mode}
              style={[
                styles.toggleBtn,
                viewMode === mode && [styles.toggleBtnActive, { backgroundColor: branchColor }],
              ]}
              onPress={() => setViewMode(mode)}
            >
              <Text
                style={[
                  styles.toggleBtnText,
                  viewMode === mode && { color: '#FFFFFF', fontWeight: glass.fontWeight.extrabold },
                ]}
              >
                {mode === 'today' ? 'Today' : 'Week'}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* ── WEEK DAY TABS (week mode) ────────────────────────────────────── */}
        {viewMode === 'week' && (
          <View style={styles.dayTabs}>
            {days.map((day) => (
              <DayPill
                key={day.num}
                label={day.label}
                isSelected={selectedDay === day.num}
                isToday={day.num === todayNum}
                color={branchColor}
                onPress={() => setSelectedDay(day.num)}
                styles={styles}
              />
            ))}
          </View>
        )}

        {/* ── SLOTS LIST ───────────────────────────────────────────────────── */}
        <SectionHeader
          title={viewMode === 'today' ? `Today · ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][todayNum]}` : `Day ${selectedDay}`}
          count={displaySlots.length}
          styles={styles}
        />

        {displaySlots.length === 0 ? (
          <GlassCard variant="default" style={styles.emptyState}>
            <Text style={styles.emptyStateEmoji}>📅</Text>
            <Text style={styles.emptyStateTitle}>No classes scheduled</Text>
            <Text style={styles.emptyStateSub}>Enjoy your free time!</Text>
          </GlassCard>
        ) : (
          displaySlots.map((slot, idx) => {
            const status = getSlotStatus(slot, now);
            return (
              <SlotCard
                key={`${slot.time}-${slot.subject}`}
                slot={slot}
                status={status}
                branchColor={branchColor}
                onNavigate={() => setActive360Modal(SEED_360_LOCATIONS[0])}
                index={idx}
                styles={styles}
              />
            );
          })
        )}

        {/* ── SETTINGS CARD ────────────────────────────────────────────────── */}
        {prefs && (
          <GlassSectionHeader title="Settings" style={{ marginTop: glass.space.xl }} />
        )}
        {prefs && (
          <GlassCard variant="default" style={styles.settingsCard}>
            <Pressable style={styles.settingsRow} onPress={() => setShowOnboarding(true)}>
              <View style={styles.settingsIcon}>
                <Ionicons name="settings-outline" size={20} color={glass.purple} />
              </View>
              <View style={styles.settingsInfo}>
                <Text style={styles.settingsTitle}>Change Branch / Division</Text>
                <Text style={styles.settingsSub}>
                  {branch?.branchLabel || 'Branch'} · Div {prefs.divisionId} · {prefs.batchLabel}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={glass.textDim} />
            </Pressable>

            <View style={styles.divider} />

            <Pressable style={styles.settingsRow} onPress={() => open360()}>
              <View style={styles.settingsIcon}>
                <Ionicons name="scan-outline" size={20} color={glass.teal} />
              </View>
              <View style={styles.settingsInfo}>
                <Text style={styles.settingsTitle}>360° Campus Navigation</Text>
                <Text style={styles.settingsSub}>Open spatial tour to find your classroom</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={glass.textDim} />
            </Pressable>
          </GlassCard>
        )}
      </ScrollView>

      {/* 360 EXPERIENCE MODAL */}
      <Spatial360Viewer
        visible={!!active360Modal}
        location={active360Modal}
        allLocations={SEED_360_LOCATIONS}
        onClose={() => setActive360Modal(null)}
      />
    </View>
  );
}


const createStyles = (glass: GlassTheme) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: glass.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: glass.space.md,
    paddingTop: 54,
    paddingBottom: glass.space.xxl,
    maxWidth: glass.maxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    marginBottom: glass.space.xl,
    paddingBottom: glass.space.md,
  },
  brandTag: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 1.2,
    marginBottom: glass.space.sm,
  },
  heading: {
    fontSize: glass.fontSize.display,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    letterSpacing: -0.5,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: glass.space.md,
    marginBottom: glass.space.xl,
  },
  statCard: {
    flex: 1,
    borderRadius: glass.radius.lg,
    paddingVertical: glass.space.md,
    paddingHorizontal: glass.space.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  statValue: {
    fontSize: glass.fontSize.xxl,
    fontWeight: glass.fontWeight.black,
  },
  statLabel: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.semibold,
    color: glass.textMuted,
    marginTop: glass.space.xs,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  toggleGlass: {
    flexDirection: 'row',
    backgroundColor: glass.bgCard,
    borderRadius: glass.radius.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: glass.border,
    marginBottom: glass.space.xl,
    width: 'auto',
    alignSelf: 'flex-start',
  },
  toggleBtn: {
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.xs,
    borderRadius: glass.radius.pill,
  },
  toolsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: glass.space.md,
  },
  toolBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  toolBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  toggleBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  toggleBtnText: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.bold,
    color: glass.textMuted,
  },
  dayTabs: {
    flexDirection: 'row',
    gap: glass.space.sm,
    marginBottom: glass.space.xl,
  },
  dayPill: {
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.xs,
    borderRadius: glass.radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    gap: glass.space.xs,
  },
  dayLabel: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.bold,
    color: glass.textMuted,
  },
  daySelectedLabel: {
    color: '#FFFFFF',
    fontWeight: glass.fontWeight.extrabold,
  },
  dayTodayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: glass.purple,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.sm,
    marginBottom: glass.space.md,
    marginTop: glass.space.xs,
  },
  sectionTitle: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.textMuted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: glass.radius.xl,
    borderWidth: 1.5,
    padding: glass.space.md,
    marginBottom: glass.space.md,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.md,
  },
  timeChip: { flexDirection: 'row', alignItems: 'center', gap: glass.space.xs },
  timeText: { fontSize: glass.fontSize.xs, color: glass.purple, fontWeight: glass.fontWeight.extrabold },
  badgeGroup: { flexDirection: 'row', gap: glass.space.xs, alignItems: 'center' },
  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: glass.space.xs,
    paddingHorizontal: glass.space.sm, paddingVertical: glass.space.xs, borderRadius: glass.radius.sm, borderWidth: 1,
  },
  statusText: { fontSize: glass.fontSize.xs, fontWeight: glass.fontWeight.extrabold, letterSpacing: 0.5 },
  endedPill: {
    paddingHorizontal: glass.space.sm, paddingVertical: glass.space.xs, borderRadius: glass.radius.sm,
    backgroundColor: 'rgba(107,114,128,0.12)',
  },
  endedText: { fontSize: glass.fontSize.xs, fontWeight: glass.fontWeight.extrabold, color: glass.textDim },
  subject: { fontSize: glass.fontSize.lg, fontWeight: glass.fontWeight.extrabold, color: glass.text, lineHeight: glass.lineHeight.tight * glass.fontSize.lg, marginBottom: glass.space.xs },
  subjectCode: { fontSize: glass.fontSize.xs, color: glass.purple, fontWeight: glass.fontWeight.bold, marginBottom: glass.space.md },
  divider: { height: 1, backgroundColor: glass.borderSubtle, marginVertical: glass.space.md },
  metaRow: { flexDirection: 'row', gap: glass.space.sm, flexWrap: 'wrap', marginBottom: glass.space.md },
  metaChip: {
    flexDirection: 'row', alignItems: 'center', gap: glass.space.xs,
    paddingHorizontal: glass.space.sm, paddingVertical: glass.space.xs,
    borderRadius: glass.radius.sm,
  },
  metaText: { fontSize: glass.fontSize.sm, color: glass.textSub, fontWeight: glass.fontWeight.bold },
  navBtn: {
    width: '100%',
    marginTop: glass.space.xs,
  },
  liveCard: {
    borderRadius: glass.radius.xl,
    borderWidth: 1.5,
    padding: glass.space.md,
    marginBottom: glass.space.md,
    overflow: 'hidden',
    position: 'relative',
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.md,
    borderColor: glass.teal + '33',
    backgroundColor: glass.tealDim,
    padding: glass.space.md,
    borderRadius: glass.radius.xl,
    borderWidth: 1.5,
  },
  emptyEmoji: { fontSize: 32 },
  emptyTitle: { fontSize: glass.fontSize.md, fontWeight: glass.fontWeight.extrabold, color: glass.text },
  emptySub: { fontSize: glass.fontSize.sm, color: glass.textMuted, fontWeight: glass.fontWeight.semibold, marginTop: glass.space.xs },
  shimmer: {
    ...StyleSheet.absoluteFill,
    borderRadius: glass.radius.xl,
  },
  liveInnerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveLeftCol: { flex: 1, gap: glass.space.xs },
  liveStatusRow: { flexDirection: 'row', alignItems: 'center', gap: glass.space.xs, marginBottom: glass.space.xs },
  liveStatusLabel: { fontSize: glass.fontSize.xs, fontWeight: glass.fontWeight.extrabold, letterSpacing: 0.8 },
  liveSubject: { fontSize: glass.fontSize.xl, fontWeight: glass.fontWeight.extrabold, color: glass.text, lineHeight: glass.lineHeight.tight * glass.fontSize.xl },
  liveMetaRow: { flexDirection: 'row', alignItems: 'center', gap: glass.space.sm, flexWrap: 'wrap' },
  liveMetaItem: { flexDirection: 'row', alignItems: 'center', gap: glass.space.xs },
  liveMetaText: { fontSize: glass.fontSize.sm, color: glass.textMuted, fontWeight: glass.fontWeight.bold },
  liveDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: glass.border },
  liveTimeText: { fontSize: glass.fontSize.xs, color: glass.textDim, fontWeight: glass.fontWeight.bold, marginTop: glass.space.xs },
  liveIconBox: {
    width: 52, height: 52, borderRadius: glass.radius.lg,
    alignItems: 'center', justifyContent: 'center', marginLeft: glass.space.md,
  },
  liveIconEmoji: { fontSize: 24 },
  prefsChip: {
    flexDirection: 'row', alignItems: 'center', gap: glass.space.sm,
    alignSelf: 'flex-start', paddingHorizontal: glass.space.md, paddingVertical: glass.space.sm,
    borderRadius: glass.radius.pill, borderWidth: 1.5,
  },
  prefsEmoji: { fontSize: 16 },
  prefsLabel: { fontSize: glass.fontSize.md, fontWeight: glass.fontWeight.extrabold },
  prefsEditDot: { width: 20, height: 20, borderRadius: glass.radius.circle, alignItems: 'center', justifyContent: 'center' },
  emptyState: {
    alignItems: 'center',
    paddingVertical: glass.space.xxl,
    paddingHorizontal: glass.space.xl,
  },
  emptyStateEmoji: { fontSize: 48, marginBottom: glass.space.md },
  emptyStateTitle: { fontSize: glass.fontSize.lg, fontWeight: glass.fontWeight.extrabold, color: glass.text, marginBottom: glass.space.xs },
  emptyStateSub: { fontSize: glass.fontSize.md, color: glass.textMuted },
  settingsCard: {
    marginBottom: glass.space.xl,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: glass.space.md,
  },
  settingsIcon: {
    width: 44,
    height: 44,
    borderRadius: glass.radius.md,
    backgroundColor: glass.purpleDim,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: glass.space.md,
  },
  settingsInfo: {
    flex: 1,
  },
  settingsTitle: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.xs,
  },
  settingsSub: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
  },
});