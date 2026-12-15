import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { formatCleanDisplayName } from '@/services/data-service';
import {
  LOST_FOUND_CATEGORIES,
  LostFoundItem,
  LostFoundItemType,
  LostFoundService,
} from '@/services/lost-found-service';

const CATEGORY_ICON_MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  'ID Cards': 'card-outline',
  Wallets: 'wallet-outline',
  Electronics: 'calculator-outline',
  Keys: 'key-outline',
  Bags: 'bag-outline',
  'Books & Notes': 'book-outline',
  Clothing: 'shirt-outline',
  Accessories: 'watch-outline',
  Other: 'cube-outline',
};

interface LostFoundModalProps {
  visible: boolean;
  onClose: () => void;
}

export function LostFoundModal({ visible, onClose }: LostFoundModalProps) {
  const { glass } = useAppTheme();
  const { profile, user } = useAuth();
  const styles = useMemo(() => createStyles(glass), [glass]);
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [activeTab, setActiveTab] = useState<'browse' | 'report'>('browse');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Report form state
  const [reportType, setReportType] = useState<LostFoundItemType>('lost');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Wallets');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [contactHint, setContactHint] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const loadData = async () => {
    const list = await LostFoundService.getItems();
    setItems(list);
  };

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, typeFilter, categoryFilter, searchQuery]);

  const handlePickWebImage = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) return;
        const img = new window.Image();
        img.onload = () => {
          const maxDim = 640;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setImageUrl(canvas.toDataURL('image/jpeg', 0.78));
          } else {
            setImageUrl(result);
          }
        };
        img.onerror = () => setImageUrl(result);
        img.src = result;
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleSubmitReport = async () => {
    if (!title.trim() || !location.trim() || !description.trim()) {
      Alert.alert('Incomplete Form', 'Please fill in the title, location, and description.');
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const reporterName = formatCleanDisplayName(profile?.name, profile?.email, user?.displayName);
    const updated = await LostFoundService.reportItem({
      type: reportType,
      title: title.trim(),
      category,
      location: location.trim(),
      eventDate: todayStr,
      description: description.trim(),
      imageUrl: imageUrl.trim() || undefined,
      contactHint: contactHint.trim() || undefined,
      userDisplayName: reporterName || 'Verified Student',
    });

    setItems(updated);
    Alert.alert('Report Submitted', 'Your item notice has been posted to the campus community.');
    setTitle('');
    setLocation('');
    setDescription('');
    setContactHint('');
    setImageUrl('');
    setActiveTab('browse');
  };

  const handleMarkResolved = async (id: string) => {
    const updated = await LostFoundService.resolveItem(id);
    if (updated.length > 0) setItems(updated);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <View style={styles.titleRow}>
                <Ionicons name="search" size={22} color={glass.purple} />
                <Text style={styles.titleText}>Campus Lost & Found</Text>
              </View>
              <Text style={styles.subtitleText}>RSCOE Tathawade Student Belongings Board</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={glass.text} />
            </Pressable>
          </View>

          {/* Top Switcher: Browse vs Report */}
          <View style={styles.segmentRow}>
            <Pressable
              style={[
                styles.segmentBtn,
                activeTab === 'browse' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveTab('browse')}
            >
              <Ionicons
                name="list-outline"
                size={16}
                color={activeTab === 'browse' ? glass.purpleBright : glass.textMuted}
              />
              <Text
                style={[
                  styles.segmentBtnText,
                  activeTab === 'browse' && styles.segmentBtnTextActive,
                ]}
              >
                Browse Items
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.segmentBtn,
                activeTab === 'report' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveTab('report')}
            >
              <Ionicons
                name="add-circle-outline"
                size={16}
                color={activeTab === 'report' ? glass.tealBright : glass.textMuted}
              />
              <Text
                style={[
                  styles.segmentBtnText,
                  activeTab === 'report' && { color: glass.tealBright, fontWeight: '700' },
                ]}
              >
                Report Item
              </Text>
            </Pressable>
          </View>

          {activeTab === 'browse' ? (
            <>
              {/* Search Bar */}
              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={16} color={glass.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search wallet, ID card, location..."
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

              {/* Type toggle: All | Lost | Found */}
              <View style={styles.typeToggleRow}>
                {(['all', 'lost', 'found'] as const).map((t) => {
                  const count =
                    t === 'all' ? items.length : items.filter((i) => i.type === t).length;
                  return (
                    <Pressable
                      key={t}
                      style={[
                        styles.typeFilterBtn,
                        typeFilter === t && styles.typeFilterBtnActive,
                      ]}
                      onPress={() => setTypeFilter(t)}
                    >
                      <Text
                        style={[
                          styles.typeFilterText,
                          typeFilter === t && styles.typeFilterTextActive,
                        ]}
                      >
                        {t.toUpperCase()} ({count})
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Categories Scroll */}
              <View style={{ marginBottom: 10 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {LOST_FOUND_CATEGORIES.map((cat) => (
                    <Pressable
                      key={cat}
                      style={[
                        styles.catPill,
                        categoryFilter === cat && styles.catPillActive,
                      ]}
                      onPress={() => setCategoryFilter(cat)}
                    >
                      <Text
                        style={[
                          styles.catPillText,
                          categoryFilter === cat && styles.catPillTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {/* Items List */}
              <ScrollView style={styles.listScroll} contentContainerStyle={{ paddingBottom: 40 }}>
                {filteredItems.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="file-tray-outline" size={32} color={glass.textDim} />
                    <Text style={styles.emptyText}>No items found matching the selected filters.</Text>
                  </View>
                ) : (
                  filteredItems.map((item) => {
                    const isFound = item.type === 'found';
                    const isResolved = item.status === 'resolved';
                    const hasPhoto = Boolean(item.imageUrl) && !failedImages[item.id];
                    const catIcon = CATEGORY_ICON_MAP[item.category] || 'cube-outline';

                    return (
                      <View
                        key={item.id}
                        style={[styles.itemCard, isResolved && { opacity: 0.68 }]}
                      >
                        <View style={styles.itemRowLayout}>
                          {/* Left Side: Item Photo Thumbnail */}
                          <Pressable
                            onPress={() => {
                              if (hasPhoto && item.imageUrl) setPreviewImageUrl(item.imageUrl);
                            }}
                            style={[
                              styles.itemThumbBox,
                              {
                                borderColor: isFound ? glass.successBorder : glass.dangerBorder,
                                backgroundColor: isFound ? glass.successDim : glass.dangerDim,
                              },
                            ]}
                          >
                            {hasPhoto ? (
                              <>
                                <Image
                                  source={{ uri: item.imageUrl }}
                                  style={styles.itemThumbImage}
                                  resizeMode="cover"
                                  onError={() =>
                                    setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                                  }
                                />
                                <View style={styles.thumbZoomTag}>
                                  <Ionicons name="expand-outline" size={11} color="#FFFFFF" />
                                </View>
                              </>
                            ) : (
                              <Ionicons
                                name={catIcon}
                                size={30}
                                color={isFound ? glass.success : glass.danger}
                              />
                            )}
                          </Pressable>

                          {/* Right Side: Item Name & Details */}
                          <View style={styles.itemBodyCol}>
                            <View style={styles.itemHeader}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <View
                                  style={[
                                    styles.typeBadge,
                                    {
                                      backgroundColor: isFound
                                        ? glass.successDim
                                        : glass.dangerDim,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.typeBadgeText,
                                      { color: isFound ? glass.success : glass.danger },
                                    ]}
                                  >
                                    {item.type.toUpperCase()}
                                  </Text>
                                </View>
                                {isResolved && (
                                  <View style={styles.resolvedBadge}>
                                    <Text style={styles.resolvedBadgeText}>CLAIMED</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={styles.itemCatBadge}>{item.category}</Text>
                            </View>

                            <Text style={styles.itemTitle} numberOfLines={2}>
                              {item.title}
                            </Text>
                            <Text style={styles.itemDesc} numberOfLines={2}>
                              {item.description}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.itemFooter}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', flex: 1 }}>
                            <View style={styles.itemFooterItem}>
                              <Ionicons name="location-outline" size={13} color={glass.purple} />
                              <Text style={styles.itemFooterText}>{item.location}</Text>
                            </View>
                            <View style={styles.itemFooterItem}>
                              <Ionicons name="calendar-outline" size={13} color={glass.textMuted} />
                              <Text style={styles.itemFooterText}>{item.eventDate}</Text>
                            </View>
                            {item.contactHint ? (
                              <View style={styles.itemFooterItem}>
                                <Ionicons name="call-outline" size={12} color={glass.teal} />
                                <Text style={[styles.itemFooterText, { color: glass.teal }]}>
                                  {item.contactHint}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          {!isResolved && (
                            <Pressable
                              onPress={() => handleMarkResolved(item.id)}
                              style={styles.claimBtn}
                            >
                              <Ionicons name="checkmark-done" size={13} color={glass.purple} />
                              <Text style={styles.claimBtnText}>Mark Claimed</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            </>
          ) : (
            /* Report Form */
            <ScrollView style={styles.listScroll} contentContainerStyle={{ paddingBottom: 40 }}>
              <View style={styles.formCard}>
                <Text style={styles.formLabel}>Item Type</Text>
                <View style={styles.formTypeRow}>
                  <Pressable
                    style={[
                      styles.formTypeBtn,
                      reportType === 'lost' && styles.formTypeBtnLostActive,
                    ]}
                    onPress={() => setReportType('lost')}
                  >
                    <Ionicons
                      name="alert-circle-outline"
                      size={16}
                      color={reportType === 'lost' ? '#FFF' : '#F87171'}
                    />
                    <Text
                      style={[
                        styles.formTypeBtnText,
                        reportType === 'lost' && { color: '#FFF' },
                      ]}
                    >
                      I Lost Something
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.formTypeBtn,
                      reportType === 'found' && styles.formTypeBtnFoundActive,
                    ]}
                    onPress={() => setReportType('found')}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color={reportType === 'found' ? '#FFF' : '#4ADE80'}
                    />
                    <Text
                      style={[
                        styles.formTypeBtnText,
                        reportType === 'found' && { color: '#FFF' },
                      ]}
                    >
                      I Found Something
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.formLabel}>Item Title</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Blue Titan Watch, ID card holder"
                  placeholderTextColor={glass.textDim}
                  value={title}
                  onChangeText={setTitle}
                />

                <Text style={styles.formLabel}>Category</Text>
                <View style={styles.categoryPickerRow}>
                  {LOST_FOUND_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <Pressable
                      key={c}
                      style={[
                        styles.catOption,
                        category === c && styles.catOptionActive,
                      ]}
                      onPress={() => setCategory(c)}
                    >
                      <Text
                        style={[
                          styles.catOptionText,
                          category === c && styles.catOptionTextActive,
                        ]}
                      >
                        {c}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.formLabel}>Campus Location</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Canteen 1st floor, Library table 5"
                  placeholderTextColor={glass.textDim}
                  value={location}
                  onChangeText={setLocation}
                />

                <Text style={styles.formLabel}>Description</Text>
                <TextInput
                  style={[styles.formInput, { height: 75, textAlignVertical: 'top' }]}
                  placeholder="Describe color, brand, condition, or identifying marks..."
                  placeholderTextColor={glass.textDim}
                  multiline
                  value={description}
                  onChangeText={setDescription}
                />

                <Text style={styles.formLabel}>Item Picture (Optional)</Text>
                <View style={styles.photoPickerRow}>
                  {Platform.OS === 'web' && (
                    <Pressable style={styles.uploadPhotoBtn} onPress={handlePickWebImage}>
                      <Ionicons name="camera-outline" size={16} color={glass.purpleBright} />
                      <Text style={styles.uploadPhotoText}>Upload Photo</Text>
                    </Pressable>
                  )}
                  <TextInput
                    style={[styles.formInput, { flex: 1, marginBottom: 0 }]}
                    placeholder="Or paste image URL (https://...)"
                    placeholderTextColor={glass.textDim}
                    value={imageUrl}
                    onChangeText={setImageUrl}
                  />
                  {Boolean(imageUrl) && (
                    <Pressable onPress={() => setImageUrl('')} style={styles.clearPhotoBtn}>
                      <Ionicons name="trash-outline" size={16} color={glass.danger} />
                    </Pressable>
                  )}
                </View>

                {Boolean(imageUrl) && (
                  <View style={styles.photoPreviewBox}>
                    <Image
                      source={{ uri: imageUrl }}
                      style={styles.photoPreviewImg}
                      resizeMode="cover"
                    />
                    <Text style={styles.photoPreviewLabel}>Picture attached • visible beside item name</Text>
                  </View>
                )}

                <Text style={styles.formLabel}>Contact / Handover Instructions</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Submitted at Security Gate 1, or WhatsApp: 98..."
                  placeholderTextColor={glass.textDim}
                  value={contactHint}
                  onChangeText={setContactHint}
                />

                <Pressable style={styles.submitBtn} onPress={handleSubmitReport}>
                  <Ionicons name="send" size={16} color="#FFF" />
                  <Text style={styles.submitBtnText}>Post Notice</Text>
                </Pressable>
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* FULL IMAGE PREVIEW LIGHTBOX */}
      {Boolean(previewImageUrl) && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setPreviewImageUrl(null)}>
          <Pressable style={styles.lightboxOverlay} onPress={() => setPreviewImageUrl(null)}>
            <View style={styles.lightboxCard}>
              <Image
                source={{ uri: previewImageUrl! }}
                style={styles.lightboxImage}
                resizeMode="contain"
              />
              <Pressable style={styles.lightboxCloseBtn} onPress={() => setPreviewImageUrl(null)}>
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
          </Pressable>
        </Modal>
      )}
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
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: glass.bgLayer,
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: glass.border,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  segmentBtnActive: {
    backgroundColor: glass.purpleDim,
    borderColor: glass.borderPurple,
    borderWidth: 1,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: glass.textMuted,
  },
  segmentBtnTextActive: {
    color: glass.purpleBright,
    fontWeight: '700',
  },
  typeToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  typeFilterBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: glass.bgLayer,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: glass.border,
  },
  typeFilterBtnActive: {
    backgroundColor: glass.purpleDim,
    borderColor: glass.purple,
  },
  typeFilterText: {
    fontSize: 11,
    fontWeight: '700',
    color: glass.textMuted,
  },
  typeFilterTextActive: {
    color: glass.purpleBright,
  },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: glass.bgLayer,
    borderWidth: 1,
    borderColor: glass.border,
  },
  catPillActive: {
    backgroundColor: glass.purpleDim,
    borderColor: glass.purple,
  },
  catPillText: {
    fontSize: 11,
    color: glass.textSub,
    fontWeight: '500',
  },
  catPillTextActive: {
    color: glass.purpleBright,
    fontWeight: '700',
  },
  listScroll: {
    flex: 1,
  },
  emptyBox: {
    alignItems: 'center',
    padding: 30,
    gap: 8,
  },
  emptyText: {
    fontSize: 12,
    color: glass.textMuted,
    textAlign: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: glass.bgInput,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: glass.text,
  },
  itemCard: {
    backgroundColor: glass.bgCard,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    ...glass.cardShadow,
  },
  itemRowLayout: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  itemThumbBox: {
    width: 86,
    height: 86,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  itemThumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbZoomTag: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBodyCol: {
    flex: 1,
    minWidth: 0,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  resolvedBadge: {
    backgroundColor: glass.purpleDim,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  resolvedBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: glass.purple,
  },
  claimBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: glass.purpleDim,
    borderWidth: 1,
    borderColor: glass.borderPurple,
  },
  claimBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: glass.purple,
  },
  photoPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  uploadPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: glass.purpleDim,
    borderWidth: 1,
    borderColor: glass.borderPurple,
  },
  uploadPhotoText: {
    fontSize: 12,
    fontWeight: '700',
    color: glass.purpleBright,
  },
  clearPhotoBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: glass.dangerDim,
  },
  photoPreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    backgroundColor: glass.bgLayer,
    borderWidth: 1,
    borderColor: glass.border,
    marginBottom: 6,
  },
  photoPreviewImg: {
    width: 54,
    height: 54,
    borderRadius: 8,
  },
  photoPreviewLabel: {
    flex: 1,
    fontSize: 11,
    color: glass.textSub,
    fontWeight: '600',
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  lightboxCard: {
    width: '100%',
    maxWidth: 460,
    height: 380,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  lightboxImage: {
    width: '100%',
    height: '100%',
  },
  lightboxCloseBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  itemCatBadge: {
    fontSize: 11,
    color: glass.textMuted,
    fontWeight: '600',
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: glass.text,
  },
  itemDesc: {
    fontSize: 12,
    color: glass.textSub,
    marginTop: 4,
    lineHeight: 16,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: glass.borderSubtle,
  },
  itemFooterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  itemFooterText: {
    fontSize: 11,
    color: glass.textMuted,
  },
  formCard: {
    backgroundColor: glass.bgCard,
    borderWidth: 1,
    borderColor: glass.border,
    borderRadius: 16,
    padding: 16,
  },
  formLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: glass.purple,
    marginBottom: 6,
    marginTop: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  formTypeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  formTypeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: glass.bgLayer,
    borderWidth: 1,
    borderColor: glass.border,
  },
  formTypeBtnLostActive: {
    backgroundColor: '#DC2626',
    borderColor: '#EF4444',
  },
  formTypeBtnFoundActive: {
    backgroundColor: '#16A34A',
    borderColor: '#22C55E',
  },
  formTypeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: glass.textSub,
  },
  formInput: {
    backgroundColor: glass.bgInput,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: glass.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: glass.text,
    fontSize: 13,
    marginBottom: 6,
  },
  categoryPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  catOption: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: glass.bgLayer,
    borderWidth: 1,
    borderColor: glass.border,
  },
  catOptionActive: {
    backgroundColor: glass.purpleDim,
    borderColor: glass.purple,
  },
  catOptionText: {
    fontSize: 11,
    color: glass.textMuted,
  },
  catOptionTextActive: {
    color: glass.purpleBright,
    fontWeight: '700',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: glass.purpleBright,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
  },
  submitBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
