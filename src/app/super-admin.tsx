import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';

import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassInput,
  GlassModal,
  GlassSectionHeader,
  GlassView,
} from '@/components/ui/glass-components';
import { GlassTheme } from '@/constants/glass-theme';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { DataService } from '@/services/data-service';
import { College, UserProfile } from '@/types';

export default function SuperAdminScreen() {
  const router = useRouter();
  const { profile, logout } = useAuth();
  const { glass, isDark, toggleTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(glass), [glass]);

  const [colleges, setColleges] = useState<College[]>([]);
  const [collegeAdmins, setCollegeAdmins] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Selection State
  const [filterCollegeId, setFilterCollegeId] = useState<string>('all');
  const [selectedCollegeForManage, setSelectedCollegeForManage] = useState<College | null>(null);

  // Add College Admin Modal
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminDesignation, setNewAdminDesignation] = useState('');
  const [newAdminCollegeId, setNewAdminCollegeId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [cols, admins] = await Promise.all([
        DataService.getColleges(),
        DataService.getCollegeAdmins(),
      ]);
      setColleges(cols);
      setCollegeAdmins(admins);
      if (cols.length > 0 && !newAdminCollegeId) {
        setNewAdminCollegeId(cols[0].id);
      }
      // Ensure all college admins are provisioned to cloud auth for multi-device access
      DataService.syncAllCollegeAdminsToCloud().catch(() => { });
    } catch (e) {
      console.error('Error loading super admin data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAddModal = (defaultCollegeId?: string) => {
    if (defaultCollegeId) {
      setNewAdminCollegeId(defaultCollegeId);
    } else if (colleges.length > 0 && !newAdminCollegeId) {
      setNewAdminCollegeId(colleges[0].id);
    }
    setShowAddAdminModal(true);
  };

  const handleCreateAdmin = async () => {
    const cleanName = newAdminName.trim();
    const cleanEmail = newAdminEmail.trim().toLowerCase();
    const cleanPassword = newAdminPassword.trim();

    if (!cleanName || !cleanEmail || !cleanPassword || !newAdminCollegeId) {
      Alert.alert('Missing Details', 'Please fill in Name, Campus Email, Password, and select a College.');
      return;
    }

    if (cleanPassword.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters long.');
      return;
    }

    try {
      setSubmitting(true);
      await DataService.addCollegeAdmin(
        {
          name: cleanName,
          email: cleanEmail,
          password: cleanPassword,
          collegeId: newAdminCollegeId,
          designation: newAdminDesignation.trim() || 'Campus Administrator & Dean',
        },
        'super_admin'
      );

      const targetCol = colleges.find((c) => c.id === newAdminCollegeId);
      Alert.alert(
        'College Admin ID Created',
        `Successfully issued College Admin credentials for ${cleanName} (${cleanEmail}) at ${targetCol?.shortName || 'the institution'}.\n\nThey can now sign in via the Staff & Admin portal.`
      );

      setShowAddAdminModal(false);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setNewAdminDesignation('');
      await loadData();
    } catch (err: any) {
      Alert.alert('Creation Failed', err?.message || 'Could not create College Admin account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAdmin = (admin: UserProfile) => {
    const targetCol = colleges.find((c) => c.id === admin.collegeId);
    Alert.alert(
      'Revoke College Admin ID',
      `Are you sure you want to delete the College Admin ID for ${admin.name} (${admin.email})?\n\nThis user will immediately lose administrative access to ${targetCol?.name || 'this campus'}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Admin ID',
          style: 'destructive',
          onPress: async () => {
            try {
              await DataService.deleteCollegeAdmin(admin.uid, 'super_admin');
              await loadData();
              Alert.alert('ID Revoked', `College Admin ID for ${admin.email} has been permanently deleted.`);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to delete College Admin account.');
            }
          },
        },
      ]
    );
  };

  const filteredAdmins =
    filterCollegeId === 'all'
      ? collegeAdmins
      : collegeAdmins.filter((a) => a.collegeId === filterCollegeId);

  const getCollegeForAdmin = (collegeId: string) => {
    return colleges.find((c) => c.id === collegeId);
  };

  return (
    <View style={styles.safeContainer}>
      {/* SUPER ADMIN HEADER */}
      <GlassView variant="default" style={styles.header}>
        <View style={styles.headerLeft}>
          <GlassView variant="default" style={styles.badge}>
            <Ionicons name="planet" size={18} color={glass.bg} />
          </GlassView>
          <View>
            <View style={styles.adminNameRow}>
              <Text style={styles.headerTitle}>SUPER ADMIN PLATFORM</Text>
              <GlassBadge variant="purple" size="sm">OMKUMAR G. INGALKAR</GlassBadge>
            </View>
            <Text style={styles.headerSub}>Platform Architect • @omkumar_01</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onPress={toggleTheme}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: glass.radius.sm,
              backgroundColor: glass.bgLayer,
              borderWidth: 1,
              borderColor: glass.borderPurple,
            }}
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={15}
              color={isDark ? glass.gold : glass.purpleBright}
            />
            <Text style={{ fontSize: 11, fontWeight: '700', color: glass.text }}>
              {isDark ? 'Light' : 'Dark'}
            </Text>
          </Pressable>
          <GlassButton
            variant="ghost"
            size="sm"
            leftIcon={<Ionicons name="swap-horizontal" size={15} color={glass.purple} />}
            onPress={() => router.replace('/login')}
          >
            Portals
          </GlassButton>
          <GlassButton
            variant="danger"
            size="sm"
            leftIcon={<Ionicons name="log-out-outline" size={18} color={glass.text} />}
            onPress={logout}
          >
            Sign Out
          </GlassButton>
        </View>
      </GlassView>

      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* STATS OVERVIEW */}
        <View style={styles.statsRow}>
          <GlassCard variant="default" style={styles.statBox}>
            <Text style={styles.statValue}>{colleges.length}</Text>
            <Text style={styles.statLabel}>Active Campuses</Text>
          </GlassCard>
          <GlassCard variant="default" style={styles.statBox}>
            <Text style={[styles.statValue, { color: glass.purple }]}>{collegeAdmins.length}</Text>
            <Text style={styles.statLabel}>College Admin IDs</Text>
          </GlassCard>
          <GlassCard variant="default" style={styles.statBox}>
            <Text style={[styles.statValue, { color: glass.teal }]}>
              {colleges.reduce((sum, c) => sum + (c.studentCount || 0), 0).toLocaleString()}
            </Text>
            <Text style={styles.statLabel}>Total Students</Text>
          </GlassCard>
        </View>

        {/* CAMPUS GRID */}
        <GlassSectionHeader
          title="Campus Management"
          action={
            <GlassButton variant="primary" size="sm" leftIcon={<Ionicons name="add" size={16} color={glass.bg} />} onPress={() => handleOpenAddModal()}>
              Add Admin
            </GlassButton>
          }
        />

        <View style={styles.campusGrid}>
          {colleges.map((college) => (
            <GlassCard key={college.id} variant="interactive" style={styles.campusCard}>
              <View style={styles.campusCardTop}>
                <Text style={styles.campusName}>{college.name}</Text>
                <GlassBadge variant="purple" size="sm">{college.shortName}</GlassBadge>
              </View>
              <Text style={styles.campusLocation}>
                <Ionicons name="location-outline" size={12} color={glass.purple} style={{ marginRight: 4 }} />
                {college.city}, {college.state}
              </Text>
              <Text style={styles.campusDomain}>{college.domain}</Text>

              <View style={styles.campusStats}>
                <View style={styles.campusStat}>
                  <Text style={styles.campusStatValue}>
                    {collegeAdmins.filter((a) => a.collegeId === college.id).length}
                  </Text>
                  <Text style={styles.campusStatLabel}>Admins</Text>
                </View>
                <View style={styles.campusStat}>
                  <Text style={styles.campusStatValue}>
                    {(college.studentCount || 0).toLocaleString()}
                  </Text>
                  <Text style={styles.campusStatLabel}>Students</Text>
                </View>
              </View>

              <View style={styles.campusActions}>
                <GlassButton
                  variant="secondary"
                  size="sm"
                  onPress={() => handleOpenAddModal(college.id)}
                  style={{ flex: 1 }}
                >
                  Add Admin
                </GlassButton>
                <GlassButton
                  variant="ghost"
                  size="sm"
                  onPress={() => {
                    setSelectedCollegeForManage(college);
                    setFilterCollegeId(college.id);
                  }}
                  style={{ flex: 1 }}
                >
                  Manage
                </GlassButton>
              </View>
            </GlassCard>
          ))}
        </View>

        {/* COLLEGE ADMIN LIST */}
        <GlassSectionHeader
          title={`College Admin IDs ${filterCollegeId !== 'all' ? `· ${getCollegeForAdmin(filterCollegeId)?.shortName}` : ''}`}
          subtitle={`${filteredAdmins.length} configured`}
        />

        {loading ? (
          <GlassCard variant="default" style={styles.loadingCard}>
            <ActivityIndicator color={glass.purple} size="large" />
          </GlassCard>
        ) : filteredAdmins.length === 0 ? (
          <GlassCard variant="default" style={styles.emptyCard}>
            <Text style={styles.emptyText}>No College Admins found.</Text>
            <GlassButton variant="primary" size="md" onPress={() => handleOpenAddModal()} style={{ marginTop: glass.space.md }}>
              Create First Admin
            </GlassButton>
          </GlassCard>
        ) : (
          <View style={styles.adminList}>
            {filteredAdmins.map((admin) => (
              <GlassCard key={admin.uid} variant="default" style={styles.adminCard}>
                <View style={styles.adminInfo}>
                  <GlassView variant="default" style={styles.adminAvatar}>
                    <Text style={styles.adminAvatarText}>{admin.name.charAt(0).toUpperCase()}</Text>
                  </GlassView>
                  <View>
                    <Text style={styles.adminName}>{admin.name}</Text>
                    <Text style={styles.adminEmail}>{admin.email}</Text>
                    <Text style={styles.adminDesignation}>{admin.designation}</Text>
                    <View style={styles.adminMetaRow}>
                      <GlassBadge variant="purple" size="sm">
                        {getCollegeForAdmin(admin.collegeId)?.shortName || admin.collegeId}
                      </GlassBadge>
                      <GlassBadge variant="teal" size="sm">
                        {admin.permissions?.length || 0} permissions
                      </GlassBadge>
                    </View>
                  </View>
                </View>
                <Pressable
                  style={styles.adminDeleteBtn}
                  onPress={() => handleDeleteAdmin(admin)}
                >
                  <Ionicons name="trash-outline" size={20} color={glass.danger} />
                </Pressable>
              </GlassCard>
            ))}
          </View>
        )}

        {/* FOOTER */}
        <Text style={styles.footerText}>
          Campus Connect Super Admin Platform • Built by OMKUMAR G. INGALKAR
        </Text>
      </ScrollView>

      {/* ADD ADMIN MODAL */}
      <GlassModal visible={showAddAdminModal} onClose={() => setShowAddAdminModal(false)} size="md">
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Create College Admin ID</Text>
          <Text style={styles.modalSub}>Issue administrative credentials for a campus</Text>

          <GlassInput
            label="Full Name"
            placeholder="Prof. Sneha Deshmukh"
            value={newAdminName}
            onChangeText={setNewAdminName}
            icon="person-outline"
          />

          <GlassInput
            label="Campus Email"
            placeholder="admin@college.edu"
            value={newAdminEmail}
            onChangeText={setNewAdminEmail}
            icon="mail-outline"
            keyboardType="email-address"
          />

          <GlassInput
            label="Password"
            placeholder="••••••••"
            value={newAdminPassword}
            onChangeText={setNewAdminPassword}
            icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
            secureTextEntry={!showPassword}
            rightElement={
              <Pressable onPress={() => setShowPassword(!showPassword)}>
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={glass.textMuted} />
              </Pressable>
            }
          />

          <GlassInput
            label="Designation (Optional)"
            placeholder="Campus Administrator & Dean"
            value={newAdminDesignation}
            onChangeText={setNewAdminDesignation}
            icon="briefcase-outline"
          />

          <View style={styles.modalField}>
            <Text style={styles.modalLabel}>Assign to College</Text>
            <View style={styles.modalSelect}>
              <TextInput
                style={styles.modalSelectText}
                value={colleges.find((c) => c.id === newAdminCollegeId)?.name || 'Select College'}
                editable={false}
              />
              <Ionicons name="chevron-down" size={18} color={glass.textMuted} />
            </View>
          </View>

          <View style={styles.modalActions}>
            <GlassButton variant="secondary" size="md" onPress={() => setShowAddAdminModal(false)} style={{ flex: 1 }}>
              Cancel
            </GlassButton>
            <GlassButton variant="primary" size="md" onPress={handleCreateAdmin} disabled={submitting} style={{ flex: 1 }}>
              {submitting ? <ActivityIndicator color={glass.bg} size="small" /> : 'Create Admin ID'}
            </GlassButton>
          </View>
        </View>
      </GlassModal>
    </View>
  );
}

const createStyles = (glass: GlassTheme) => StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: glass.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: glass.space.md,
    paddingTop: 50,
    paddingBottom: glass.space.md,
    marginBottom: glass.space.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.md,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: glass.radius.md,
    backgroundColor: glass.purpleBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.sm,
    flexWrap: 'wrap',
  },
  headerTitle: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 1,
  },
  headerSub: {
    fontSize: glass.fontSize.md,
    color: glass.textSub,
    marginTop: 1,
    fontWeight: glass.fontWeight.medium,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.sm,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: glass.space.md,
    paddingBottom: glass.space.xl,
    maxWidth: glass.maxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: glass.space.md,
    marginBottom: glass.space.xl,
  },
  statBox: {
    flex: 1,
    padding: glass.space.md,
    alignItems: 'center',
    borderRadius: glass.radius.lg,
  },
  statValue: {
    fontSize: glass.fontSize.xxl,
    fontWeight: glass.fontWeight.black,
    color: glass.text,
  },
  statLabel: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.semibold,
    color: glass.textMuted,
    marginTop: glass.space.xs,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  campusGrid: {
    gap: glass.space.md,
    marginBottom: glass.space.xl,
  },
  campusCard: {
    padding: glass.space.md,
  },
  campusCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.xs,
  },
  campusName: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  campusLocation: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginBottom: glass.space.xs,
    flexDirection: 'row',
    alignItems: 'center',
  },
  campusDomain: {
    fontSize: glass.fontSize.xs,
    color: glass.textDim,
    marginBottom: glass.space.md,
    fontFamily: 'monospace',
  },
  campusStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: glass.space.md,
    paddingVertical: glass.space.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: glass.border,
  },
  campusStat: {
    alignItems: 'center',
  },
  campusStatValue: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.black,
    color: glass.text,
  },
  campusStatLabel: {
    fontSize: glass.fontSize.xs,
    color: glass.textMuted,
    fontWeight: glass.fontWeight.semibold,
    marginTop: glass.space.xs,
  },
  campusActions: {
    flexDirection: 'row',
    gap: glass.space.sm,
  },
  adminList: {
    gap: glass.space.md,
    marginBottom: glass.space.xl,
  },
  adminCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: glass.space.md,
  },
  adminInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.md,
    flex: 1,
  },
  adminAvatar: {
    width: 44,
    height: 44,
    borderRadius: glass.radius.circle,
    backgroundColor: glass.purpleDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminAvatarText: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.black,
    color: glass.purple,
  },
  adminName: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  adminEmail: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginTop: glass.space.xs,
  },
  adminDesignation: {
    fontSize: glass.fontSize.xs,
    color: glass.purple,
    fontWeight: glass.fontWeight.semibold,
    marginTop: glass.space.xs,
  },
  adminMetaRow: {
    flexDirection: 'row',
    gap: glass.space.xs,
    marginTop: glass.space.sm,
  },
  adminDeleteBtn: {
    padding: glass.space.xs,
  },
  loadingCard: {
    alignItems: 'center',
    paddingVertical: glass.space.xl,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: glass.space.xl,
  },
  emptyText: {
    color: glass.textMuted,
    marginBottom: glass.space.md,
  },
  modalContent: {
    padding: glass.space.md,
    gap: glass.space.md,
  },
  modalTitle: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    textAlign: 'center',
  },
  modalSub: {
    fontSize: glass.fontSize.md,
    color: glass.textMuted,
    textAlign: 'center',
    marginBottom: glass.space.md,
  },
  modalField: {
    marginBottom: glass.space.sm,
  },
  modalLabel: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.textMuted,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: glass.space.xs,
  },
  modalSelect: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: glass.bgInput,
    borderRadius: glass.radius.md,
    borderWidth: 1,
    borderColor: glass.border,
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.sm,
  },
  modalSelectText: {
    color: glass.text,
    fontSize: glass.fontSize.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: glass.space.md,
    marginTop: glass.space.md,
  },
  footerText: {
    textAlign: 'center',
    color: glass.textDim,
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.medium,
    marginTop: glass.space.xl,
  },
});