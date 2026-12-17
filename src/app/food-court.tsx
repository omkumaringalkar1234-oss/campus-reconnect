import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';

import { CampusTheme, DarkThemeColors, LightThemeColors } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { DataService } from '@/services/data-service';
import { SoundService } from '@/services/sound-service';
import { Order, OrderStatus, FoodItem, FoodCategory } from '@/types';

const PRESET_DISHES = [
  {
    name: 'Vada Pav',
    category: 'Popular' as FoodCategory,
    price: '15',
    prep: '5',
    image: 'https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=500&q=80',
  },
  {
    name: 'Masala Dosa',
    category: 'Meals' as FoodCategory,
    price: '45',
    prep: '15',
    image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=500&q=80',
  },
  {
    name: 'Cold Coffee',
    category: 'Drinks' as FoodCategory,
    price: '30',
    prep: '5',
    image: 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?auto=format&fit=crop&w=500&q=80',
  },
  {
    name: 'Veg Cheese Sandwich',
    category: 'Quick Bites' as FoodCategory,
    price: '40',
    prep: '8',
    image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=500&q=80',
  },
  {
    name: 'Paneer Hakka Noodles',
    category: 'Meals' as FoodCategory,
    price: '70',
    prep: '12',
    image: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=500&q=80',
  },
  {
    name: 'Masala Chai',
    category: 'Drinks' as FoodCategory,
    price: '12',
    prep: '5',
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=500&q=80',
  },
];

export default function FoodCourtScreen() {
  const router = useRouter();
  const { college, profile, logout } = useAuth();
  const { isDark, toggleTheme } = useAppTheme();
  const themeColors = useMemo(() => (isDark ? DarkThemeColors : LightThemeColors), [isDark]);
  const styles = useMemo(() => createStyles(themeColors, isDark), [themeColors, isDark]);

  // Mode: Live Orders vs Menu Management
  const [viewMode, setViewMode] = useState<'orders' | 'menu'>('orders');

  // Orders State
  const [activeTab, setActiveTab] = useState<OrderStatus | 'all'>('placed');
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrderForOtp, setSelectedOrderForOtp] = useState<Order | null>(null);
  const [enteredOtp, setEnteredOtp] = useState('');
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpFeedback, setOtpFeedback] = useState<{ success: boolean; message: string } | null>(null);

  // Audio Chime & Real-Time Alert State
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newOrderAlert, setNewOrderAlert] = useState<{
    order: Order;
    count: number;
    itemsSummary: string;
  } | null>(null);
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const isInitialLoadRef = useRef<boolean>(true);
  const alertDismissTimerRef = useRef<any>(null);

  // Food Items & Menu Management State
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Add Dish Modal
  const [showAddDishModal, setShowAddDishModal] = useState(false);
  const [dishName, setDishName] = useState('');
  const [dishCategory, setDishCategory] = useState<FoodCategory>('Snacks');
  const [dishPrice, setDishPrice] = useState('');
  const [dishPrepTime, setDishPrepTime] = useState('10');
  const [dishDesc, setDishDesc] = useState('');
  const [dishIsVeg, setDishIsVeg] = useState(true);
  const [dishImageUrl, setDishImageUrl] = useState('');

  // Edit Dish Modal
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editPrepTime, setEditPrepTime] = useState('');
  const [editAvailable, setEditAvailable] = useState(true);

  const tabs: { key: OrderStatus | 'all'; label: string }[] = [
    { key: 'placed', label: 'New Orders' },
    { key: 'accepted', label: 'Accepted' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'ready', label: 'Ready' },
    { key: 'completed', label: 'Completed' },
  ];

  const myFoodCourtId = profile?.assignedFoodCourtId || 'fc_jspm_main';
  const myStallNumber = profile?.stallNumber;

  const loadCanteenData = async () => {
    const activeCollegeId = college?.id || 'col_jspm_tathawade';
    try {
      const [allOrds, allItems] = await Promise.all([
        DataService.getOrders(activeCollegeId),
        DataService.getFoodItems(activeCollegeId, undefined, true),
      ]);

      // Filter orders to this stall's foodCourtId or stallNumber
      const ords = allOrds.filter((o) => {
        if (o.foodCourtId === myFoodCourtId) return true;
        if (myStallNumber && o.stallNumber === myStallNumber) return true;
        // For stalls 1-4 (shared food court), also match generic fc_jspm_main
        if (myStallNumber && myStallNumber >= 1 && myStallNumber <= 4 && o.foodCourtId === 'fc_jspm_main') return true;
        return false;
      });

      // Filter menu items to this stall's foodCourtId or stallNumber
      const items = allItems.filter((i) => {
        if (i.foodCourtId === myFoodCourtId) return true;
        if (myStallNumber && i.stallNumber === myStallNumber) return true;
        // For stalls 1-4, also show items under fc_jspm_main
        if (myStallNumber && myStallNumber >= 1 && myStallNumber <= 4 && i.foodCourtId === 'fc_jspm_main') return true;
        return false;
      });

      // Detect brand-new incoming orders in 'placed' status
      if (isInitialLoadRef.current) {
        knownOrderIdsRef.current = new Set(ords.map((o) => o.id));
        isInitialLoadRef.current = false;
      } else {
        const brandNewOrders = ords.filter(
          (o) => !knownOrderIdsRef.current.has(o.id) && o.orderStatus === 'placed'
        );

        if (brandNewOrders.length > 0) {
          // Play kitchen alert chime
          SoundService.playNewOrderChime();

          // Prepare visual alert for newest incoming order
          const latest = brandNewOrders[0];
          const itemsSummary =
            latest.items
              ?.map((it) => `${it.quantity}x ${it.name || 'Dish'}`)
              .join(', ') || `${latest.items?.length || 1} items`;

          setNewOrderAlert({
            order: latest,
            count: brandNewOrders.length,
            itemsSummary,
          });

          // Auto-dismiss alert banner after 7 seconds
          if (alertDismissTimerRef.current) {
            clearTimeout(alertDismissTimerRef.current);
          }
          alertDismissTimerRef.current = setTimeout(() => {
            setNewOrderAlert(null);
          }, 7000);
        }

        // Keep known order IDs up to date
        knownOrderIdsRef.current = new Set(ords.map((o) => o.id));
      }

      setOrders(ords);
      setFoodItems(items);
    } catch (e) {
      console.error('Error loading canteen data:', e);
    }
  };

  useEffect(() => {
    SoundService.isSoundEnabled().then((enabled) => setSoundEnabled(enabled));
  }, []);

  const handleToggleSound = async () => {
    await SoundService.unlockAudioContext();
    const next = !soundEnabled;
    setSoundEnabled(next);
    await SoundService.setSoundEnabled(next);
    if (next) {
      SoundService.playNewOrderChime();
    }
  };

  const handleTestChime = async () => {
    await SoundService.testChime();
  };

  const handleViewAlertOrder = () => {
    setActiveTab('placed');
    setViewMode('orders');
    setNewOrderAlert(null);
  };

  useEffect(() => {
    if (profile && profile.role !== 'food_court_staff' && profile.role !== 'college_admin' && profile.role !== 'super_admin') {
      router.replace('/(student)' as any);
      return;
    }
  }, [profile]);

  useEffect(() => {
    loadCanteenData();
    const interval = setInterval(loadCanteenData, 3000); // Fast 3-second live order polling

    const handleStorage = (e: any) => {
      if (e.key === 'cc_orders' || e.key === 'cc_food_items' || e.key === 'cc_payout_config') {
        loadCanteenData();
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorage);
    }

    return () => {
      clearInterval(interval);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
      }
    };
  }, [college]);

  const filteredOrders = orders.filter((o) => {
    if (activeTab === 'all') return true;
    return o.orderStatus === activeTab;
  });

  const filteredFoodItems = foodItems.filter((item) => {
    const matchesCat =
      selectedCategory === 'All' || item.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      !menuSearch.trim() ||
      item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
      (item.stallName && item.stallName.toLowerCase().includes(menuSearch.toLowerCase())) ||
      item.description.toLowerCase().includes(menuSearch.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      await DataService.updateOrderStatus(orderId, nextStatus, profile?.name || 'Staff');
      await loadCanteenData();
    } catch (e: any) {
      alert(e.message || 'Status transition failed');
    }
  };

  const handleConfirmCash = async (orderId: string) => {
    try {
      await DataService.confirmCashPayment(orderId, profile?.name || 'Staff');
      await loadCanteenData();
    } catch (e: any) {
      alert(e.message || 'Payment update failed');
    }
  };

  // 1-Click Cash Pickup at Counter (No OTP needed for cash orders)
  const handleCompleteCashPickup = async (orderId: string) => {
    try {
      await DataService.completeCashOrderWithoutOtp(orderId, profile?.name || 'Food Court Staff');
      await loadCanteenData();
    } catch (e: any) {
      alert(e.message || 'Failed to complete cash pickup');
    }
  };

  const handleVerifyOtp = async () => {
    if (!selectedOrderForOtp || !enteredOtp.trim()) return;

    try {
      setOtpVerifying(true);
      setOtpFeedback(null);
      const res = await DataService.verifyPickupOtp(
        selectedOrderForOtp.id,
        enteredOtp.trim(),
        profile?.name || 'Staff'
      );
      setOtpFeedback(res);
      if (res.success) {
        await loadCanteenData();
        setTimeout(() => {
          setSelectedOrderForOtp(null);
          setEnteredOtp('');
          setOtpFeedback(null);
        }, 1500);
      }
    } catch (e: any) {
      setOtpFeedback({ success: false, message: e.message || 'Verification failed' });
    } finally {
      setOtpVerifying(false);
    }
  };

  // Stock and Price Handlers
  const handleToggleStock = async (itemId: string) => {
    try {
      await DataService.toggleFoodItemAvailability(itemId);
      await loadCanteenData();
    } catch (e: any) {
      alert(e.message || 'Failed to toggle availability');
    }
  };

  const handleAddDish = async () => {
    if (!dishName.trim() || !dishPrice.trim()) {
      alert('Please provide a dish name and price');
      return;
    }
    const priceNum = parseFloat(dishPrice.trim());
    if (isNaN(priceNum) || priceNum <= 0) {
      alert('Please enter a valid price in ₹');
      return;
    }
    const activeCollegeId = college?.id || 'col_jspm_tathawade';
    const newItem: FoodItem = {
      id: `food_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      collegeId: activeCollegeId,
      foodCourtId: myFoodCourtId,
      stallNumber: myStallNumber,
      stallName: profile?.stallName,
      name: dishName.trim(),
      category: dishCategory,
      description: dishDesc.trim() || 'Freshly prepared at the campus food counter.',
      price: priceNum,
      prepTimeMinutes: parseInt(dishPrepTime.trim(), 10) || 10,
      imageUrl:
        dishImageUrl.trim() ||
        'https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=500&q=80',
      available: true,
      isVeg: dishIsVeg,
    };
    await DataService.addFoodItem(newItem);
    setShowAddDishModal(false);
    setDishName('');
    setDishPrice('');
    setDishDesc('');
    setDishImageUrl('');
    await loadCanteenData();
  };

  const handleStartEdit = (item: FoodItem) => {
    setEditingItem(item);
    setEditPrice(item.price.toString());
    setEditPrepTime(item.prepTimeMinutes.toString());
    setEditAvailable(item.available);
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    const priceNum = parseFloat(editPrice.trim());
    if (isNaN(priceNum) || priceNum <= 0) {
      alert('Please enter a valid price');
      return;
    }
    await DataService.updateFoodItem(editingItem.id, {
      price: priceNum,
      prepTimeMinutes: parseInt(editPrepTime.trim(), 10) || editingItem.prepTimeMinutes,
      available: editAvailable,
    });
    setEditingItem(null);
    await loadCanteenData();
  };

  const handleDeleteItem = async (itemId: string) => {
    await DataService.deleteFoodItem(itemId);
    await loadCanteenData();
  };

  return (
    <View style={styles.safeContainer}>
      {/* FOOD COURT TOP NAV */}
      <View style={styles.navBar}>
        <View style={styles.navLeft}>
          <View style={styles.badge}>
            <Text style={{ fontSize: 12, fontWeight: '900', color: themeColors.pillActiveText }}>
              #{myStallNumber || '?'}
            </Text>
          </View>
          <View>
            <Text style={styles.navTitle}>
              {profile?.stallName || 'FOOD COURT COUNTER'}
            </Text>
            <Text style={styles.navSub}>
              Stall #{myStallNumber || '?'} • Staff:{' '}
              <Text style={{ color: themeColors.primary, fontWeight: '700' }}>
                {profile?.name || 'Staff'}
              </Text>
            </Text>
          </View>
        </View>

        <View style={styles.navRight}>
          <Pressable
            style={[
              styles.soundToggleBtn,
              soundEnabled ? styles.soundToggleBtnActive : styles.soundToggleBtnMuted,
            ]}
            onPress={handleToggleSound}
          >
            <Ionicons
              name={soundEnabled ? 'volume-high' : 'volume-mute'}
              size={15}
              color={soundEnabled ? '#10B981' : themeColors.textMuted}
            />
            <Text
              style={[
                styles.soundToggleText,
                soundEnabled && styles.soundToggleTextActive,
              ]}
            >
              {soundEnabled ? 'Chime ON' : 'Muted'}
            </Text>
          </Pressable>

          {soundEnabled && (
            <Pressable style={styles.soundTestBtn} onPress={handleTestChime}>
              <Ionicons name="musical-notes" size={13} color={themeColors.primary} />
            </Pressable>
          )}

          <Pressable
            accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            style={styles.themeToggleBtn}
            onPress={toggleTheme}
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={15}
              color={isDark ? '#FBBF24' : themeColors.primary}
            />
            <Text style={styles.themeToggleText}>{isDark ? 'Light' : 'Dark'}</Text>
          </Pressable>

          <Pressable style={styles.switchPortalBtn} onPress={() => router.replace('/login')}>
            <Ionicons name="swap-horizontal" size={16} color={themeColors.primary} />
            <Text style={styles.switchPortalText}>Portals</Text>
          </Pressable>
          <Pressable style={styles.logoutBtn} onPress={logout}>
            <Ionicons name="log-out-outline" size={18} color={themeColors.danger} />
          </Pressable>
        </View>
      </View>

      {/* TOP MODE SWITCHER */}
      <View style={styles.modeBar}>
        <Pressable
          style={[styles.modeBtn, viewMode === 'orders' && styles.activeModeBtn]}
          onPress={() => setViewMode('orders')}
        >
          <Ionicons
            name="receipt"
            size={15}
            color={viewMode === 'orders' ? themeColors.pillActiveText : themeColors.primary}
          />
          <Text style={[styles.modeBtnText, viewMode === 'orders' && styles.activeModeBtnText]}>
            Orders ({orders.length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.modeBtn, viewMode === 'menu' && styles.activeModeBtn]}
          onPress={() => setViewMode('menu')}
        >
          <Ionicons
            name="restaurant"
            size={15}
            color={viewMode === 'menu' ? themeColors.pillActiveText : themeColors.primary}
          />
          <Text style={[styles.modeBtnText, viewMode === 'menu' && styles.activeModeBtnText]}>
            Menu ({foodItems.length})
          </Text>
        </Pressable>
      </View>

      {/* REAL-TIME NEW ORDER VISUAL ALERT BANNER */}
      {newOrderAlert && (
        <View style={styles.alertBanner}>
          <View style={styles.alertBannerLeft}>
            <View style={styles.alertPulseIcon}>
              <Ionicons name="notifications" size={18} color="#0D1411" />
            </View>
            <View style={styles.alertBannerContent}>
              <View style={styles.alertBannerBadgeRow}>
                <Text style={styles.alertBannerTitle}>
                  🔔 NEW ORDER {newOrderAlert.count > 1 ? `(${newOrderAlert.count} INCOMING)` : ''} RECEIVED!
                </Text>
                <View style={styles.alertLiveTag}>
                  <Text style={styles.alertLiveTagText}>JUST NOW</Text>
                </View>
              </View>
              <Text style={styles.alertBannerCustomer} numberOfLines={1}>
                <Text style={{ fontWeight: '800', color: '#FFFFFF' }}>
                  {newOrderAlert.order.studentName || 'Student'}
                </Text>
                {' '}({newOrderAlert.order.studentIdentifier || 'Campus Customer'}) • {newOrderAlert.itemsSummary}
              </Text>
            </View>
          </View>

          <View style={styles.alertBannerRight}>
            <View style={styles.alertTotalBadge}>
              <Text style={styles.alertTotalText}>₹{newOrderAlert.order.total}</Text>
            </View>
            <Pressable style={styles.alertViewBtn} onPress={handleViewAlertOrder}>
              <Ionicons name="arrow-forward-circle" size={16} color="#0D1411" />
              <Text style={styles.alertViewBtnText}>View</Text>
            </Pressable>
            <Pressable style={styles.alertDismissBtn} onPress={() => setNewOrderAlert(null)}>
              <Ionicons name="close" size={18} color="#A7F3D0" />
            </Pressable>
          </View>
        </View>
      )}

      {viewMode === 'orders' ? (
        <>
          {/* QUEUE STATUS TABS */}
          <View style={styles.tabsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {tabs.map((tab) => {
            const count = orders.filter((o) => o.orderStatus === tab.key).length;
            const isActive = activeTab === tab.key;
            const isAttention = tab.key === 'placed' && count > 0;
            return (
              <Pressable
                key={tab.key}
                style={[
                  styles.queueTab,
                  isActive && styles.activeQueueTab,
                  isAttention && !isActive && styles.queueTabAttention,
                ]}
                onPress={() => {
                  SoundService.unlockAudioContext();
                  setActiveTab(tab.key);
                }}
              >
                <Text style={[styles.queueTabText, isActive && styles.activeQueueTabText]}>
                  {tab.label}
                </Text>
                {count > 0 && (
                  <View
                    style={[
                      styles.tabCountBadge,
                      isActive && styles.activeTabCountBadge,
                      isAttention && styles.tabCountBadgeAttention,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabCountText,
                        isActive && styles.activeTabCountText,
                        isAttention && styles.tabCountTextAttention,
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* ORDER LIST */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
      >
        {filteredOrders.length === 0 ? (
          <View style={styles.emptyQueue}>
            <Ionicons name="checkmark-done-circle" size={48} color={themeColors.primary} />
            <Text style={styles.emptyTitle}>Queue is Clear</Text>
            <Text style={styles.emptySub}>No orders currently in {activeTab} stage.</Text>
          </View>
        ) : (
          filteredOrders.map((order) => (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.orderTopRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={styles.orderNumRow}>
                    <Text style={styles.orderNum}>{order.orderNumber}</Text>
                    <Text style={styles.orderTimeText}>
                      {new Date(order.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>

                  {/* PROMINENT CUSTOMER NAME DISPLAY */}
                  <View style={styles.customerCardBadge}>
                    <Ionicons name="person-circle" size={18} color={themeColors.primary} />
                    <Text style={styles.customerNameText}>
                      {order.studentName || 'Student Customer'}
                    </Text>
                    <Text style={styles.customerIdText}>
                      ({order.studentIdentifier || 'Student'})
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.paymentStatusBadge,
                    order.paymentStatus === 'cash_received' || order.paymentStatus === 'paid'
                      ? styles.paymentStatusPaidBadge
                      : styles.paymentStatusCashBadge,
                  ]}
                >
                  <Ionicons
                    name={order.paymentMethod === 'UPI' ? 'qr-code' : 'cash'}
                    size={13}
                    color={
                      order.paymentStatus === 'cash_received' || order.paymentStatus === 'paid'
                        ? themeColors.pillActiveText
                        : isDark
                        ? '#FDE047'
                        : themeColors.warning
                    }
                  />
                  <Text
                    style={[
                      styles.paymentStatusText,
                      order.paymentStatus === 'cash_received' || order.paymentStatus === 'paid'
                        ? styles.paymentStatusPaidText
                        : styles.paymentStatusCashText,
                    ]}
                  >
                    {order.paymentMethod === 'UPI'
                      ? order.paymentStatus === 'paid'
                        ? 'UPI · PAID'
                        : order.paymentStatus === 'failed'
                        ? 'UPI · FAILED'
                        : 'UPI · PENDING'
                      : order.paymentStatus === 'cash_received'
                      ? 'CASH RECEIVED'
                      : 'CASH DUE'}
                  </Text>
                </View>
              </View>

              {/* Items Breakdown */}
              <View style={styles.itemsList}>
                {order.items.map((item, idx) => (
                  <View key={idx} style={styles.itemRow}>
                    <Text style={styles.itemQty}>{item.quantity}×</Text>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemPrice}>₹{item.subtotal}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Grand Total</Text>
                <Text style={styles.totalValue}>₹{order.total}</Text>
              </View>

              {/* Action Buttons based on order stage */}
              <View style={styles.orderActions}>
                {order.orderStatus === 'placed' && (
                  <Pressable
                    style={styles.actionBtnPrimary}
                    onPress={() => handleStatusChange(order.id, 'accepted')}
                  >
                    <Ionicons name="checkmark" size={16} color={themeColors.pillActiveText} />
                    <Text style={styles.actionBtnPrimaryText}>Accept Order</Text>
                  </Pressable>
                )}

                {order.orderStatus === 'accepted' && (
                  <Pressable
                    style={styles.actionBtnPrimary}
                    onPress={() => handleStatusChange(order.id, 'preparing')}
                  >
                    <Ionicons name="flame" size={16} color={themeColors.pillActiveText} />
                    <Text style={styles.actionBtnPrimaryText}>Start Preparing</Text>
                  </Pressable>
                )}

                {order.orderStatus === 'preparing' && (
                  <Pressable
                    style={styles.actionBtnReady}
                    onPress={() => handleStatusChange(order.id, 'ready')}
                  >
                    <Ionicons name="notifications" size={16} color={themeColors.pillActiveText} />
                    <Text style={styles.actionBtnReadyText}>Mark Ready & Alert Student</Text>
                  </Pressable>
                )}

                {order.orderStatus === 'ready' && (
                  <View style={styles.readyActions}>
                    <Pressable
                      style={styles.cashPickupBtn}
                      onPress={() => handleCompleteCashPickup(order.id)}
                    >
                      <Ionicons name="cash" size={18} color="#0D1411" />
                      <Text style={styles.cashPickupBtnText}>
                        💵 Receive Cash (₹{order.total}) & Hand Over Food
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.actionBtnOtpSecondary}
                      onPress={() => {
                        setSelectedOrderForOtp(order);
                        setEnteredOtp('');
                        setOtpFeedback(null);
                      }}
                    >
                      <Ionicons name="keypad" size={14} color={themeColors.primary} />
                      <Text style={styles.actionBtnOtpSecondaryText}>
                        Or Verify 4-Digit OTP ({order.pickupOtp})
                      </Text>
                    </Pressable>
                  </View>
                )}

                {order.orderStatus === 'completed' && (
                  <View style={styles.completedBadge}>
                    <Ionicons name="checkmark-circle" size={16} color={themeColors.primary} />
                    <Text style={styles.completedText}>
                      Completed & Handed Over at{' '}
                      {order.pickupVerifiedAt
                        ? new Date(order.pickupVerifiedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'counter'}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>
        </>
      ) : (
        /* MENU & PRICING MANAGEMENT */
        <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
          {/* MENU HEADER WITH METRICS & ADD DISH */}
          <View style={styles.menuHeaderCard}>
            <View style={styles.menuHeaderLeft}>
              <Text style={styles.menuHeaderTitle}>Canteen Item Catalog</Text>
              <Text style={styles.menuHeaderSub}>
                Full control for canteen staff: toggle in-stock, edit pricing, or add new dishes.
              </Text>
              <View style={styles.menuMetricsRow}>
                <View style={styles.menuMetricBadge}>
                  <Text style={styles.menuMetricBadgeText}>{foodItems.length} Total Dishes</Text>
                </View>
                <View style={[styles.menuMetricBadge, styles.inStockMetricBadge]}>
                  <Ionicons name="checkmark-circle" size={12} color="#34D399" />
                  <Text style={styles.inStockMetricText}>
                    {foodItems.filter((i) => i.available).length} In Stock
                  </Text>
                </View>
                <View style={[styles.menuMetricBadge, styles.soldOutMetricBadge]}>
                  <Ionicons name="close-circle" size={12} color="#F87171" />
                  <Text style={styles.soldOutMetricText}>
                    {foodItems.filter((i) => !i.available).length} Sold Out
                  </Text>
                </View>
              </View>
            </View>

            <Pressable
              style={styles.addDishBtn}
              onPress={() => {
                setDishName('');
                setDishPrice('');
                setDishDesc('');
                setDishImageUrl('');
                setShowAddDishModal(true);
              }}
            >
              <Ionicons name="add" size={18} color={themeColors.pillActiveText} />
              <Text style={styles.addDishBtnText}>+ Add Dish</Text>
            </Pressable>
          </View>

          {/* SEARCH BAR */}
          <View style={styles.menuSearchContainer}>
            <Ionicons name="search" size={18} color={themeColors.textMuted} />
            <TextInput
              style={styles.menuSearchInput}
              placeholder="Search dishes or items..."
              placeholderTextColor={themeColors.textDim}
              value={menuSearch}
              onChangeText={setMenuSearch}
            />
            {menuSearch ? (
              <Pressable onPress={() => setMenuSearch('')}>
                <Ionicons name="close-circle" size={18} color={themeColors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {/* CATEGORY FILTER PILLS */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryPillsScroll}
          >
            {[
              'All',
              'Popular',
              'Quick Bites',
              'Meals',
              'South Indian',
              'Drinks',
              'Chinese',
              'Parathas & Rolls',
              'Burgers & Fast Food',
            ].map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.categoryPill, isSelected && styles.activeCategoryPill]}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text
                    style={[
                      styles.categoryPillText,
                      isSelected && styles.activeCategoryPillText,
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* FOOD ITEMS LIST */}
          <View style={styles.foodItemList}>
            {filteredFoodItems.length === 0 ? (
              <View style={styles.emptyQueue}>
                <Ionicons name="fast-food-outline" size={48} color={themeColors.textDim} />
                <Text style={styles.emptyTitle}>No Dishes Found</Text>
                <Text style={styles.emptySub}>Add a new dish to your canteen menu.</Text>
              </View>
            ) : (
              filteredFoodItems.map((item) => (
                <View
                  key={item.id}
                  style={[styles.dishCard, !item.available && styles.dishCardSoldOut]}
                >
                  <View style={styles.dishTopRow}>
                    {item.imageUrl ? (
                      <Image source={{ uri: item.imageUrl }} style={styles.dishThumb} />
                    ) : (
                      <View style={styles.dishThumbPlaceholder}>
                        <Ionicons name="fast-food" size={24} color={themeColors.primary} />
                      </View>
                    )}

                    <View style={styles.dishInfo}>
                      <View style={styles.dishTitleRow}>
                        <View
                          style={[
                            styles.vegBadge,
                            item.isVeg ? styles.vegBadgeVeg : styles.vegBadgeNonVeg,
                          ]}
                        >
                          <View
                            style={[
                              styles.vegDot,
                              item.isVeg ? styles.vegDotVeg : styles.vegDotNonVeg,
                            ]}
                          />
                        </View>
                        <Text style={styles.dishName}>{item.name}</Text>
                      </View>

                      <Text style={styles.dishCategoryMeta}>
                        {item.stallName ? `${item.stallName} • ` : ''}
                        {item.category} • Prep: {item.prepTimeMinutes}m
                      </Text>
                      <Text style={styles.dishDesc} numberOfLines={2}>
                        {item.description}
                      </Text>
                      <Text style={styles.dishPriceText}>₹{item.price}</Text>
                    </View>
                  </View>

                  {/* CONTROLS ROW: TOGGLE STOCK, EDIT PRICE, DELETE */}
                  <View style={styles.dishControlRow}>
                    <Pressable
                      style={[
                        styles.stockToggleBtn,
                        item.available
                          ? styles.stockToggleInStock
                          : styles.stockToggleSoldOut,
                      ]}
                      onPress={() => handleToggleStock(item.id)}
                    >
                      <Ionicons
                        name={item.available ? 'checkmark-circle' : 'close-circle'}
                        size={15}
                        color={item.available ? '#34D399' : '#F87171'}
                      />
                      <Text
                        style={[
                          styles.stockToggleBtnText,
                          item.available ? styles.stockInText : styles.stockOutText,
                        ]}
                      >
                        {item.available ? 'IN STOCK' : 'SOLD OUT'}
                      </Text>
                    </Pressable>

                    <View style={styles.dishActionButtons}>
                      <Pressable
                        style={styles.dishEditBtn}
                        onPress={() => handleStartEdit(item)}
                      >
                        <Ionicons name="create-outline" size={14} color={themeColors.primary} />
                        <Text style={styles.dishEditBtnText}>Edit</Text>
                      </Pressable>

                      <Pressable
                        style={styles.dishDeleteBtn}
                        onPress={() => handleDeleteItem(item.id)}
                      >
                        <Ionicons name="trash-outline" size={15} color={themeColors.danger} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {/* ADD DISH MODAL */}
      {showAddDishModal && (
        <Modal
          visible={showAddDishModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowAddDishModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalTop}>
                <Text style={styles.modalHeading}>Add New Dish to Canteen</Text>
                <Pressable onPress={() => setShowAddDishModal(false)}>
                  <Ionicons name="close-circle" size={24} color={themeColors.textMuted} />
                </Pressable>
              </View>

              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                {/* PRESET CHIPS */}
                <Text style={styles.inputLabel}>Quick Preset Fill</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.presetScroll}
                >
                  {PRESET_DISHES.map((p) => (
                    <Pressable
                      key={p.name}
                      style={styles.presetChip}
                      onPress={() => {
                        setDishName(p.name);
                        setDishCategory(p.category);
                        setDishPrice(p.price);
                        setDishPrepTime(p.prep);
                        setDishImageUrl(p.image);
                        setDishDesc(`Freshly prepared hot ${p.name} at canteen counter.`);
                      }}
                    >
                      <Ionicons name="flash" size={12} color={themeColors.primary} />
                      <Text style={styles.presetChipText}>{p.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <Text style={styles.inputLabel}>Dish Name *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Paneer Roll"
                  placeholderTextColor={themeColors.textDim}
                  value={dishName}
                  onChangeText={setDishName}
                />

                <View style={styles.formRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Price (₹) *</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. 50"
                      placeholderTextColor={themeColors.textDim}
                      keyboardType="numeric"
                      value={dishPrice}
                      onChangeText={setDishPrice}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>Prep Time (mins)</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. 10"
                      placeholderTextColor={themeColors.textDim}
                      keyboardType="numeric"
                      value={dishPrepTime}
                      onChangeText={setDishPrepTime}
                    />
                  </View>
                </View>

                {/* CATEGORY SELECTOR */}
                <Text style={styles.inputLabel}>Category</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.catSelectScroll}
                >
                  {(['Popular', 'Meals', 'Snacks', 'Drinks', 'Quick Bites'] as FoodCategory[]).map(
                    (cat) => (
                      <Pressable
                        key={cat}
                        style={[
                          styles.catSelectChip,
                          dishCategory === cat && styles.catSelectChipActive,
                        ]}
                        onPress={() => setDishCategory(cat)}
                      >
                        <Text
                          style={[
                            styles.catSelectChipText,
                            dishCategory === cat && styles.catSelectChipTextActive,
                          ]}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    )
                  )}
                </ScrollView>

                {/* VEG / NON-VEG TOGGLE */}
                <View style={styles.vegToggleRow}>
                  <Text style={styles.inputLabel}>Food Type</Text>
                  <Pressable
                    style={[styles.vegToggleBtn, dishIsVeg && styles.vegToggleBtnActive]}
                    onPress={() => setDishIsVeg(!dishIsVeg)}
                  >
                    <View
                      style={[styles.vegDot, dishIsVeg ? styles.vegDotVeg : styles.vegDotNonVeg]}
                    />
                    <Text style={styles.vegToggleText}>
                      {dishIsVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.inputLabel}>Description</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Delicious ingredients and spices..."
                  placeholderTextColor={themeColors.textDim}
                  value={dishDesc}
                  onChangeText={setDishDesc}
                />

                <Text style={styles.inputLabel}>Image URL</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="https://images.unsplash.com/..."
                  placeholderTextColor={themeColors.textDim}
                  value={dishImageUrl}
                  onChangeText={setDishImageUrl}
                />
              </ScrollView>

              <Pressable style={styles.saveDishBtn} onPress={handleAddDish}>
                <Ionicons name="checkmark-circle" size={18} color={themeColors.pillActiveText} />
                <Text style={styles.saveDishBtnText}>Save Dish to Canteen</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}

      {/* EDIT DISH MODAL */}
      {editingItem && (
        <Modal
          visible={!!editingItem}
          transparent
          animationType="fade"
          onRequestClose={() => setEditingItem(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalTop}>
                <Text style={styles.modalHeading}>Edit: {editingItem.name}</Text>
                <Pressable onPress={() => setEditingItem(null)}>
                  <Ionicons name="close-circle" size={24} color={themeColors.textMuted} />
                </Pressable>
              </View>

              <Text style={styles.inputLabel}>Price (₹)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Price in ₹"
                placeholderTextColor={themeColors.textDim}
                keyboardType="numeric"
                value={editPrice}
                onChangeText={setEditPrice}
              />

              <Text style={styles.inputLabel}>Prep Time (minutes)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Minutes"
                placeholderTextColor={themeColors.textDim}
                keyboardType="numeric"
                value={editPrepTime}
                onChangeText={setEditPrepTime}
              />

              <View style={styles.vegToggleRow}>
                <Text style={styles.inputLabel}>Stock Status</Text>
                <Pressable
                  style={[
                    styles.stockToggleBtn,
                    editAvailable ? styles.stockToggleInStock : styles.stockToggleSoldOut,
                  ]}
                  onPress={() => setEditAvailable(!editAvailable)}
                >
                  <Ionicons
                    name={editAvailable ? 'checkmark-circle' : 'close-circle'}
                    size={16}
                    color={editAvailable ? '#34D399' : '#F87171'}
                  />
                  <Text
                    style={[
                      styles.stockToggleBtnText,
                      editAvailable ? styles.stockInText : styles.stockOutText,
                    ]}
                  >
                    {editAvailable ? 'IN STOCK' : 'SOLD OUT'}
                  </Text>
                </Pressable>
              </View>

              <Pressable style={styles.saveDishBtn} onPress={handleSaveEdit}>
                <Ionicons name="checkmark-circle" size={18} color={themeColors.pillActiveText} />
                <Text style={styles.saveDishBtnText}>Update Dish Details</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}

      {/* SECURE OTP VERIFICATION MODAL */}
      {selectedOrderForOtp && (
        <Modal
          visible={!!selectedOrderForOtp}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedOrderForOtp(null)}
        >
          <View style={styles.otpModalOverlay}>
            <View style={styles.otpModalCard}>
              <View style={styles.otpModalTop}>
                <View style={styles.otpIconCircle}>
                  <Ionicons name="shield-checkmark" size={24} color={themeColors.pillActiveText} />
                </View>
                <Pressable onPress={() => setSelectedOrderForOtp(null)}>
                  <Ionicons name="close-circle" size={26} color={themeColors.textMuted} />
                </Pressable>
              </View>

              <Text style={styles.otpModalTitle}>Verify 4-Digit Pickup OTP</Text>
              <Text style={styles.otpModalSubtitle}>
                Ask student{' '}
                <Text style={{ color: themeColors.primary, fontWeight: '800' }}>
                  {selectedOrderForOtp.studentName}
                </Text>{' '}
                for their 4-digit pickup code for order {selectedOrderForOtp.orderNumber}.
              </Text>

              <TextInput
                style={styles.otpInput}
                placeholder="4-digit OTP (e.g. 4827)"
                placeholderTextColor={themeColors.textDim}
                keyboardType="number-pad"
                maxLength={4}
                value={enteredOtp}
                onChangeText={setEnteredOtp}
              />

              {otpFeedback && (
                <View
                  style={[
                    styles.feedbackBox,
                    otpFeedback.success ? styles.feedbackSuccess : styles.feedbackError,
                  ]}
                >
                  <Ionicons
                    name={otpFeedback.success ? 'checkmark-circle' : 'alert-circle'}
                    size={18}
                    color={otpFeedback.success ? themeColors.primary : themeColors.danger}
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      otpFeedback.success ? styles.feedbackSuccessText : styles.feedbackErrorText,
                    ]}
                  >
                    {otpFeedback.message}
                  </Text>
                </View>
              )}

              <View style={styles.otpModalButtons}>
                <Pressable
                  style={[styles.verifyOtpBtn, otpVerifying && { opacity: 0.7 }]}
                  onPress={handleVerifyOtp}
                  disabled={otpVerifying}
                >
                  {otpVerifying ? (
                    <ActivityIndicator color={themeColors.pillActiveText} />
                  ) : (
                    <Text style={styles.verifyOtpBtnText}>Verify & Complete Pickup</Text>
                  )}
                </Pressable>

                <Pressable
                  style={styles.cancelOtpBtn}
                  onPress={() => setSelectedOrderForOtp(null)}
                >
                  <Text style={styles.cancelOtpBtnText}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

type FoodThemeColors = typeof DarkThemeColors;

const createStyles = (themeColors: FoodThemeColors, isDark: boolean) => {
  const borderSubtle = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 30, 23, 0.08)';
  const borderCard = isDark ? 'rgba(142, 228, 175, 0.15)' : 'rgba(21, 128, 61, 0.14)';
  const surfaceInner = isDark ? '#0E1712' : '#F2F7F4';
  const surfaceDeep = isDark ? '#0A120E' : '#EDF4EF';
  const surfaceChip = isDark ? '#1A2C23' : '#E8F3ED';
  const modalOverlayBg = isDark ? 'rgba(0, 0, 0, 0.78)' : 'rgba(15, 30, 23, 0.45)';

  return StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: themeColors.background,
    ...(Platform.OS === 'web' ? { minHeight: '100vh' as any } : {}),
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: themeColors.tabBarBg,
    borderBottomWidth: 1,
    borderBottomColor: themeColors.cardBorder,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: themeColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: themeColors.text,
    letterSpacing: 0.5,
  },
  navSub: {
    fontSize: 11,
    color: themeColors.textMuted,
    marginTop: 1,
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: themeColors.pillInactiveBg,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  themeToggleText: {
    color: themeColors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  switchPortalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: themeColors.pillInactiveBg,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  switchPortalText: {
    color: themeColors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  logoutBtn: {
    padding: 6,
  },
  tabsContainer: {
    backgroundColor: themeColors.tabBarBg,
    borderBottomWidth: 1,
    borderBottomColor: borderSubtle,
  },
  tabsScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  queueTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: themeColors.pillInactiveBg,
    borderWidth: 1,
    borderColor: borderCard,
  },
  activeQueueTab: {
    backgroundColor: themeColors.primary,
    borderColor: themeColors.primary,
  },
  queueTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: themeColors.textMuted,
  },
  activeQueueTabText: {
    color: themeColors.pillActiveText,
    fontWeight: '800',
  },
  tabCountBadge: {
    backgroundColor: surfaceChip,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeTabCountBadge: {
    backgroundColor: isDark ? '#0D1411' : 'rgba(255,255,255,0.22)',
  },
  tabCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: themeColors.primary,
  },
  activeTabCountText: {
    color: isDark ? themeColors.primary : '#FFFFFF',
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
    maxWidth: 680,
    alignSelf: 'center',
    width: '100%',
  },
  emptyQueue: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: themeColors.text,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: themeColors.textMuted,
    marginTop: 4,
  },
  orderCard: {
    backgroundColor: themeColors.card,
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: borderCard,
    ...CampusTheme.shadows.card,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderNumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 6,
  },
  orderNum: {
    fontSize: 18,
    fontWeight: '800',
    color: themeColors.text,
  },
  orderTimeText: {
    fontSize: 11,
    color: themeColors.textMuted,
    fontWeight: '600',
  },
  customerCardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: themeColors.primaryDim,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  customerNameText: {
    fontSize: 14,
    fontWeight: '800',
    color: themeColors.text,
  },
  customerIdText: {
    fontSize: 12,
    fontWeight: '700',
    color: themeColors.primary,
  },
  studentInfo: {
    fontSize: 13,
    color: themeColors.primary,
    marginTop: 2,
    fontWeight: '600',
  },
  paymentStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  paymentStatusPaidBadge: {
    backgroundColor: themeColors.primary,
    borderColor: themeColors.primary,
  },
  paymentStatusCashBadge: {
    backgroundColor: themeColors.warningBg,
    borderColor: themeColors.warning,
  },
  paymentStatusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  paymentStatusPaidText: {
    color: themeColors.pillActiveText,
    fontWeight: '900',
  },
  paymentStatusCashText: {
    color: isDark ? '#FDE047' : themeColors.warning,
    fontWeight: '800',
  },
  itemsList: {
    backgroundColor: surfaceInner,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemQty: {
    fontSize: 13,
    fontWeight: '800',
    color: themeColors.primary,
    width: 26,
  },
  itemName: {
    flex: 1,
    fontSize: 13,
    color: themeColors.text,
    fontWeight: '500',
  },
  itemPrice: {
    fontSize: 13,
    color: themeColors.textMuted,
    fontWeight: '600',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: themeColors.textMuted,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: themeColors.text,
  },
  orderActions: {
    gap: 8,
  },
  actionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: themeColors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  actionBtnPrimaryText: {
    color: themeColors.pillActiveText,
    fontSize: 13,
    fontWeight: '800',
  },
  actionBtnReady: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 12,
  },
  actionBtnReadyText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  readyActions: {
    gap: 10,
  },
  cashPickupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FBBF24',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    ...CampusTheme.shadows.button,
  },
  cashPickupBtnText: {
    color: '#0D1411',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  actionBtnOtpSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: themeColors.pillInactiveBg,
    borderRadius: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  actionBtnOtpSecondaryText: {
    color: themeColors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  cashConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FBBF24',
    borderRadius: 12,
    paddingVertical: 10,
  },
  cashConfirmText: {
    color: '#0D1411',
    fontSize: 12,
    fontWeight: '800',
  },
  actionBtnOtp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: themeColors.primary,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    ...CampusTheme.shadows.button,
  },
  actionBtnOtpText: {
    color: themeColors.pillActiveText,
    fontSize: 13,
    fontWeight: '800',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  completedText: {
    fontSize: 12,
    color: themeColors.primary,
    fontWeight: '600',
  },
  otpModalOverlay: {
    flex: 1,
    backgroundColor: modalOverlayBg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  otpModalCard: {
    backgroundColor: themeColors.card,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 440,
    borderWidth: 1,
    borderColor: themeColors.cardBorder,
  },
  otpModalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  otpIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: themeColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpModalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: themeColors.text,
    marginBottom: 6,
  },
  otpModalSubtitle: {
    fontSize: 13,
    color: themeColors.textMuted,
    lineHeight: 18,
    marginBottom: 20,
  },
  otpInput: {
    backgroundColor: themeColors.inputBg,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: themeColors.primary,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 20,
    fontWeight: '800',
    color: themeColors.text,
    letterSpacing: 4,
    textAlign: 'center',
    marginBottom: 16,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  feedbackSuccess: {
    backgroundColor: themeColors.successBg,
    borderWidth: 1,
    borderColor: themeColors.primary,
  },
  feedbackError: {
    backgroundColor: themeColors.dangerBg,
    borderWidth: 1,
    borderColor: themeColors.danger,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  feedbackSuccessText: {
    color: themeColors.primary,
  },
  feedbackErrorText: {
    color: themeColors.danger,
  },
  otpModalButtons: {
    gap: 10,
  },
  verifyOtpBtn: {
    backgroundColor: themeColors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  verifyOtpBtnText: {
    color: themeColors.pillActiveText,
    fontSize: 14,
    fontWeight: '800',
  },
  cancelOtpBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  cancelOtpBtnText: {
    color: themeColors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },

  // MODE SWITCHER BAR
  modeBar: {
    flexDirection: 'row',
    backgroundColor: themeColors.tabBarBg,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: borderSubtle,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: themeColors.pillInactiveBg,
    borderWidth: 1,
    borderColor: borderCard,
  },
  activeModeBtn: {
    backgroundColor: themeColors.primary,
    borderColor: themeColors.primary,
  },
  modeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: themeColors.primary,
  },
  activeModeBtnText: {
    color: themeColors.pillActiveText,
  },

  // MENU CATALOG HEADER
  menuHeaderCard: {
    backgroundColor: themeColors.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: borderCard,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 12,
  },
  menuHeaderLeft: {
    flex: 1,
    minWidth: 200,
  },
  menuHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: themeColors.text,
    marginBottom: 4,
  },
  menuHeaderSub: {
    fontSize: 12,
    color: themeColors.textMuted,
    lineHeight: 17,
    marginBottom: 12,
  },
  menuMetricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  menuMetricBadge: {
    backgroundColor: themeColors.pillInactiveBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: borderSubtle,
  },
  menuMetricBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: themeColors.text,
  },
  inStockMetricBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: themeColors.successBg,
    borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(16, 185, 129, 0.3)',
  },
  inStockMetricText: {
    fontSize: 11,
    fontWeight: '700',
    color: themeColors.success,
  },
  soldOutMetricBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: themeColors.dangerBg,
    borderColor: isDark ? 'rgba(248, 113, 113, 0.3)' : 'rgba(239, 68, 68, 0.3)',
  },
  soldOutMetricText: {
    fontSize: 11,
    fontWeight: '700',
    color: themeColors.danger,
  },
  addDishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: themeColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  addDishBtnText: {
    color: themeColors.pillActiveText,
    fontWeight: '800',
    fontSize: 13,
  },

  // SEARCH & CATEGORY BAR
  menuSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: themeColors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: themeColors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    marginBottom: 12,
  },
  menuSearchInput: {
    flex: 1,
    fontSize: 14,
    color: themeColors.text,
  },
  categoryPillsScroll: {
    gap: 8,
    paddingBottom: 14,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: themeColors.pillInactiveBg,
    borderWidth: 1,
    borderColor: borderSubtle,
  },
  activeCategoryPill: {
    backgroundColor: themeColors.primary,
    borderColor: themeColors.primary,
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: themeColors.textMuted,
  },
  activeCategoryPillText: {
    color: themeColors.pillActiveText,
    fontWeight: '700',
  },

  // FOOD ITEMS CARDS
  foodItemList: {
    gap: 14,
    paddingBottom: 20,
  },
  dishCard: {
    backgroundColor: themeColors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: borderCard,
  },
  dishCardSoldOut: {
    opacity: 0.65,
    borderColor: 'rgba(248, 113, 113, 0.35)',
  },
  dishTopRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 14,
  },
  dishThumb: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: surfaceChip,
  },
  dishThumbPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: surfaceChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dishInfo: {
    flex: 1,
  },
  dishTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  vegBadge: {
    width: 15,
    height: 15,
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vegBadgeVeg: {
    borderColor: themeColors.success,
  },
  vegBadgeNonVeg: {
    borderColor: themeColors.danger,
  },
  vegDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  vegDotVeg: {
    backgroundColor: themeColors.success,
  },
  vegDotNonVeg: {
    backgroundColor: themeColors.danger,
  },
  dishName: {
    fontSize: 16,
    fontWeight: '800',
    color: themeColors.text,
    flex: 1,
  },
  dishCategoryMeta: {
    fontSize: 11,
    color: themeColors.textDim,
    marginBottom: 4,
  },
  dishDesc: {
    fontSize: 12,
    color: themeColors.textMuted,
    lineHeight: 16,
    marginBottom: 6,
  },
  dishPriceText: {
    fontSize: 16,
    fontWeight: '900',
    color: themeColors.primary,
  },

  // DISH CONTROLS
  dishControlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: borderSubtle,
  },
  stockToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  stockToggleInStock: {
    backgroundColor: themeColors.successBg,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(16, 185, 129, 0.3)',
  },
  stockToggleSoldOut: {
    backgroundColor: themeColors.dangerBg,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(248, 113, 113, 0.3)' : 'rgba(239, 68, 68, 0.3)',
  },
  stockToggleBtnText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  stockInText: {
    color: themeColors.success,
  },
  stockOutText: {
    color: themeColors.danger,
  },
  dishActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dishEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: themeColors.pillInactiveBg,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  dishEditBtnText: {
    color: themeColors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  dishDeleteBtn: {
    backgroundColor: themeColors.dangerBg,
    padding: 7,
    borderRadius: 8,
  },

  // MODAL STYLES FOR DISH ADD/EDIT
  modalOverlay: {
    flex: 1,
    backgroundColor: modalOverlayBg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: themeColors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
    padding: 22,
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: themeColors.text,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: themeColors.textMuted,
    marginBottom: 6,
    marginTop: 8,
  },
  textInput: {
    backgroundColor: themeColors.inputBg,
    borderWidth: 1,
    borderColor: themeColors.inputBorder,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: themeColors.text,
    fontSize: 14,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
  },
  presetScroll: {
    gap: 8,
    paddingBottom: 8,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: surfaceChip,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  presetChipText: {
    color: themeColors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  catSelectScroll: {
    gap: 8,
    paddingBottom: 8,
  },
  catSelectChip: {
    backgroundColor: surfaceDeep,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: borderSubtle,
  },
  catSelectChipActive: {
    backgroundColor: themeColors.primary,
    borderColor: themeColors.primary,
  },
  catSelectChipText: {
    color: themeColors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  catSelectChipTextActive: {
    color: themeColors.pillActiveText,
    fontWeight: '800',
  },
  vegToggleRow: {
    marginTop: 8,
  },
  vegToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: surfaceDeep,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: borderSubtle,
    alignSelf: 'flex-start',
  },
  vegToggleBtnActive: {
    borderColor: themeColors.primaryBorder,
  },
  vegToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: themeColors.text,
  },
  saveDishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: themeColors.primary,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 18,
  },
  saveDishBtnText: {
    color: themeColors.pillActiveText,
    fontSize: 14,
    fontWeight: '800',
  },

  // BANK & PAYOUT STYLES
  bankHeaderCard: {
    backgroundColor: themeColors.card,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: borderCard,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  bankHeaderLeft: {
    flex: 1,
    minWidth: 240,
  },
  bankHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: themeColors.text,
  },
  bankHeaderSub: {
    fontSize: 12,
    color: themeColors.textMuted,
    marginTop: 3,
    lineHeight: 18,
  },
  updateBankBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: themeColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  updateBankBtnText: {
    color: themeColors.pillActiveText,
    fontWeight: '800',
    fontSize: 13,
  },
  bankToastBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: themeColors.successBg,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  bankToastText: {
    color: themeColors.success,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  bankHeroCard: {
    backgroundColor: themeColors.card,
    borderRadius: 20,
    padding: 22,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
    ...CampusTheme.shadows.card,
  },
  bankHeroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  bankLogoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bankIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: themeColors.pillInactiveBg,
    borderWidth: 1,
    borderColor: themeColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bankHeroName: {
    fontSize: 17,
    fontWeight: '800',
    color: themeColors.text,
  },
  bankHeroType: {
    fontSize: 11,
    color: themeColors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: themeColors.successBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : 'rgba(16, 185, 129, 0.3)',
  },
  verifiedPillText: {
    color: themeColors.success,
    fontSize: 11,
    fontWeight: '800',
  },
  bankDetailsGrid: {
    backgroundColor: surfaceInner,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    gap: 12,
  },
  bankDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  bankDetailLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: themeColors.textMuted,
  },
  bankDetailVal: {
    fontSize: 13,
    fontWeight: '700',
    color: themeColors.text,
  },
  accountNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accountNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: themeColors.primary,
    letterSpacing: 1,
  },
  revealBtn: {
    padding: 4,
  },
  bankVpaHighlight: {
    color: themeColors.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  bankHeroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: borderSubtle,
  },
  changeBankBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: themeColors.pillInactiveBg,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  changeBankBtnText: {
    color: themeColors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  syncMetaText: {
    fontSize: 11,
    color: themeColors.textMuted,
    fontWeight: '600',
  },
  payoutMetricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  payoutMetricCard: {
    flex: 1,
    minWidth: 140,
    backgroundColor: themeColors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: borderCard,
  },
  payoutMetricLabel: {
    fontSize: 11,
    color: themeColors.textMuted,
    fontWeight: '700',
    marginBottom: 6,
  },
  payoutMetricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: themeColors.text,
  },
  payoutMetricSub: {
    fontSize: 10,
    color: themeColors.primary,
    fontWeight: '600',
    marginTop: 4,
  },
  guideCard: {
    backgroundColor: themeColors.card,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: borderCard,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  guideTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: themeColors.text,
  },
  guideOptionBox: {
    backgroundColor: surfaceDeep,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: borderSubtle,
  },
  guideOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  guideOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: themeColors.text,
  },
  guideOptionBadge: {
    backgroundColor: themeColors.successBg,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  guideOptionBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: themeColors.success,
  },
  guideOptionText: {
    fontSize: 12,
    color: themeColors.textMuted,
    lineHeight: 18,
  },
  stepsList: {
    gap: 8,
    marginTop: 8,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNum: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: themeColors.pillInactiveBg,
    color: themeColors.primary,
    textAlign: 'center',
    lineHeight: 20,
    fontSize: 11,
    fontWeight: '800',
  },
  stepText: {
    fontSize: 12,
    color: themeColors.textMuted,
    flex: 1,
    lineHeight: 18,
  },
  settlementLogRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: surfaceDeep,
    padding: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: borderSubtle,
  },
  settlementLogLeft: {
    gap: 2,
  },
  settlementOrderNum: {
    fontSize: 13,
    fontWeight: '700',
    color: themeColors.text,
  },
  settlementUtr: {
    fontSize: 11,
    color: themeColors.textDim,
  },
  settlementLogRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  settlementAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: themeColors.success,
  },
  settlementStatusBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: themeColors.primary,
  },
  bankPresetScroll: {
    gap: 8,
    paddingBottom: 6,
  },
  bankPresetChip: {
    backgroundColor: surfaceChip,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  bankPresetChipActive: {
    backgroundColor: themeColors.primary,
    borderColor: themeColors.primary,
  },
  bankPresetChipText: {
    color: themeColors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  bankPresetChipTextActive: {
    color: themeColors.pillActiveText,
    fontWeight: '800',
  },
  providerToggleRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 6,
  },
  providerChip: {
    backgroundColor: surfaceDeep,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: borderSubtle,
  },
  providerChipActive: {
    backgroundColor: themeColors.pillInactiveBg,
    borderColor: themeColors.primary,
  },
  providerChipText: {
    fontSize: 11,
    color: themeColors.textMuted,
    fontWeight: '700',
  },
  providerChipTextActive: {
    color: themeColors.primary,
    fontWeight: '800',
  },
  pennyNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: themeColors.primaryDim,
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
  },
  pennyNoticeText: {
    fontSize: 11,
    color: themeColors.textMuted,
    flex: 1,
    lineHeight: 16,
  },

  // Audio chime & Sound Controls
  soundToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: themeColors.pillInactiveBg,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: borderSubtle,
  },
  soundToggleBtnActive: {
    backgroundColor: themeColors.successBg,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  soundToggleBtnMuted: {
    backgroundColor: themeColors.pillInactiveBg,
    borderColor: borderSubtle,
  },
  soundToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: themeColors.textMuted,
  },
  soundToggleTextActive: {
    color: '#10B981',
  },
  soundTestBtn: {
    backgroundColor: themeColors.pillInactiveBg,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: themeColors.primaryBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Real-time Visual Alert Banner
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#064E3B',
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: '#34D399',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  alertBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  alertPulseIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#34D399',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBannerContent: {
    flex: 1,
  },
  alertBannerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  alertBannerTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#A7F3D0',
    letterSpacing: 0.5,
  },
  alertLiveTag: {
    backgroundColor: '#059669',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  alertLiveTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  alertBannerCustomer: {
    fontSize: 13,
    color: '#E6F4EA',
    marginTop: 2,
  },
  alertBannerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 10,
  },
  alertTotalBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  alertTotalText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  alertViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#34D399',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  alertViewBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D1411',
  },
  alertDismissBtn: {
    padding: 4,
  },

  // Attention Badges for New Orders Tab
  queueTabAttention: {
    borderColor: isDark ? 'rgba(52, 211, 153, 0.5)' : 'rgba(16, 185, 129, 0.5)',
    backgroundColor: isDark ? 'rgba(52, 211, 153, 0.08)' : 'rgba(16, 185, 129, 0.1)',
  },
  tabCountBadgeAttention: {
    backgroundColor: '#34D399',
  },
  tabCountTextAttention: {
    color: '#0D1411',
    fontWeight: '900',
  },
  });
};

