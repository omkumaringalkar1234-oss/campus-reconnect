import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { GlassTheme } from '@/constants/glass-theme';
import { useAppTheme } from '@/context/theme-context';
import {
  CAMPUS_CONTACTS,
  handleContactAction
} from '@/services/contacts-data';

interface CampusContactsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function CampusContactsModal({ visible, onClose }: CampusContactsModalProps) {
  const { glass } = useAppTheme();
  const styles = useMemo(() => createStyles(glass), [glass]);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCategories = CAMPUS_CONTACTS.map((cat) => {
    if (!searchQuery.trim()) return cat;
    const q = searchQuery.toLowerCase();
    const items = cat.items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.designationOrNote.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q)
    );
    return { ...cat, items };
  }).filter((cat) => cat.items.length > 0);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <View style={styles.titleRow}>
                <Ionicons name="call" size={22} color={glass.purple} />
                <Text style={styles.titleText}>Important Campus Contacts</Text>
              </View>
              <Text style={styles.subtitleText}>Emergency Helplines, Admission & TPO Directory</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={glass.text} />
            </Pressable>
          </View>

          {/* Search bar */}
          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color={glass.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search contacts, faculty or helplines..."
              placeholderTextColor={glass.textDim}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color={glass.textMuted} />
              </Pressable>
            )}
          </View>

          {/* Contact Lists by Category */}
          <ScrollView style={styles.listScroll} contentContainerStyle={{ paddingBottom: 40 }}>
            {filteredCategories.map((cat) => (
              <View key={cat.category} style={styles.categorySection}>
                <View style={styles.categoryHeader}>
                  <Ionicons name={cat.iconName as any} size={16} color={glass.purpleBright} />
                  <Text style={styles.categoryTitle}>{cat.category}</Text>
                </View>

                {cat.items.map((item) => {
                  let actionIcon = 'call-outline';
                  let actionBg = 'rgba(22, 163, 74, 0.14)';
                  let actionColor = glass.success;
                  let actionText = 'Call';

                  if (item.actionType === 'email') {
                    actionIcon = 'mail-outline';
                    actionBg = glass.purpleDim;
                    actionColor = glass.purpleBright;
                    actionText = 'Email';
                  } else if (item.actionType === 'whatsapp') {
                    actionIcon = 'logo-whatsapp';
                    actionBg = 'rgba(37, 211, 102, 0.16)';
                    actionColor = '#16A34A';
                    actionText = 'Chat';
                  } else if (item.actionType === 'map') {
                    actionIcon = 'map-outline';
                    actionBg = glass.goldDim;
                    actionColor = glass.gold;
                    actionText = 'Maps';
                  }

                  return (
                    <View key={item.id} style={styles.contactCard}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.contactName}>{item.name}</Text>
                        <Text style={styles.contactNote}>{item.designationOrNote}</Text>
                        <Text style={styles.contactValue}>{item.value}</Text>
                      </View>

                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: actionBg, borderColor: `${actionColor}40` }]}
                        onPress={() => handleContactAction(item)}
                      >
                        <Ionicons name={actionIcon as any} size={15} color={actionColor} />
                        <Text style={[styles.actionBtnText, { color: actionColor }]}>
                          {actionText}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (glass: GlassTheme) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: glass.bgModal,
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: glass.bgElevated,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: glass.borderPurple,
    maxHeight: '92%',
    minHeight: '75%',
    paddingTop: 18,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    fontSize: 18,
    fontWeight: '700',
    color: glass.text,
    fontFamily: 'SpaceGrotesk_700Bold',
  },
  subtitleText: {
    fontSize: 11,
    color: glass.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: glass.bgLayer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: glass.bgInput,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: glass.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    color: glass.text,
    fontSize: 13,
  },
  listScroll: {
    flex: 1,
  },
  categorySection: {
    marginBottom: 18,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  categoryTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: glass.purple,
    letterSpacing: 0.5,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: glass.bgCard,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  contactName: {
    fontSize: 14,
    fontWeight: '700',
    color: glass.text,
  },
  contactNote: {
    fontSize: 11,
    color: glass.textMuted,
    marginTop: 1,
  },
  contactValue: {
    fontSize: 12,
    color: glass.purple,
    fontWeight: '600',
    marginTop: 3,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
