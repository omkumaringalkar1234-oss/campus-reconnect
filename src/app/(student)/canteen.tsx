import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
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
  Alert,
} from 'react-native';

import { GlassTheme } from '@/constants/glass-theme';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/context/theme-context';
import { DataService, formatCleanDisplayName } from '@/services/data-service';
import {
  CANTEEN_RECEIVER_NAME,
  CANTEEN_UPI_ID,
  PaymentService,
  UpiAppOption,
  launchDirectUpiIntent,
} from '@/services/payment-service';
import { SoundService } from '@/services/sound-service';
import { FoodItem, Order, OrderStatus, PaymentMethod } from '@/types';
import {
  GlassCard,
  GlassView,
  GlassBadge,
  GlassPill,
  GlassButton,
  GlassModal,
  GlassAvatar,
  GlassSectionHeader,
} from '@/components/ui/glass-components';

export default function CanteenScreen() {
  const router = useRouter();
  const { college, profile } = useAuth();
  const { glass } = useAppTheme();
  const styles = useMemo(() => createStyles(glass), [glass]);

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [selectedStall, setSelectedStall] = useState<string>('All Stalls');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non-veg'>('all');
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartModalVisible, setCartModalVisible] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod>('CASH');
  const [selectedUpiApp, setSelectedUpiApp] = useState<UpiAppOption>('gpay');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Direct UPI Intent Payment Status Screen State
  const [upiStatusModalVisible, setUpiStatusModalVisible] = useState(false);
  const [upiPaymentState, setUpiPaymentState] = useState<'pending' | 'success' | 'failed'>('pending');
  const [upiOrder, setUpiOrder] = useState<Order | null>(null);
  const [upiTransactionId, setUpiTransactionId] = useState('');
  const [upiUriString, setUpiUriString] = useState('');
  const [upiNotice, setUpiNotice] = useState<string | null>(null);
  const [upiConfirming, setUpiConfirming] = useState(false);

  // Order History State
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const prevOrderStatusesRef = React.useRef<Record<string, OrderStatus>>({});
  const isInitialStudentLoadRef = React.useRef<boolean>(true);

  const categories = [
    'All',
    'Popular',
    'Quick Bites',
    'Meals',
    'South Indian',
    'Drinks',
    'Chinese',
    'Parathas & Rolls',
    'Burgers & Fast Food',
  ];

  const loadMenuAndHistory = async () => {
    const activeCollegeId = college?.id || 'col_jspm_tathawade';
    const activeStudentUid = profile?.uid || '';
    try {
      const [items, ords] = await Promise.all([
        DataService.getFoodItems(activeCollegeId),
        DataService.getOrders(activeCollegeId, activeStudentUid),
      ]);

      // Trigger order ready chime when food is ready for student pickup
      if (isInitialStudentLoadRef.current) {
        ords.forEach((o) => {
          prevOrderStatusesRef.current[o.id] = o.orderStatus;
        });
        isInitialStudentLoadRef.current = false;
      } else {
        const newlyReadyOrders = ords.filter((o) => {
          const prevStatus = prevOrderStatusesRef.current[o.id];
          return o.orderStatus === 'ready' && prevStatus && prevStatus !== 'ready';
        });

        if (newlyReadyOrders.length > 0) {
          SoundService.playOrderReadyChime();
        }

        ords.forEach((o) => {
          prevOrderStatusesRef.current[o.id] = o.orderStatus;
        });
      }

      setFoodItems(items);
      setMyOrders(ords);
    } catch (e) {
      console.error('Error loading food menu:', e);
    }
  };

  useEffect(() => {
    loadMenuAndHistory();
    const interval = setInterval(loadMenuAndHistory, 3000);
    let handleStorage: any;
    if (typeof window !== 'undefined') {
      handleStorage = (e: StorageEvent) => {
        if (e.key === 'cc_orders') {
          loadMenuAndHistory();
        }
      };
      window.addEventListener('storage', handleStorage);
    }
    return () => {
      clearInterval(interval);
      if (typeof window !== 'undefined' && handleStorage) {
        window.removeEventListener('storage', handleStorage);
      }
    };
  }, [college, profile]);

  const activeOrders = myOrders.filter(
    (o) => o.orderStatus !== 'completed' && o.orderStatus !== 'cancelled'
  );

  const getStatusLabel = (status: OrderStatus) => {
    switch (status) {
      case 'placed':
        return '🕒 Order Placed';
      case 'accepted':
        return '👨‍🍳 Accepted';
      case 'preparing':
        return '🔥 Preparing';
      case 'ready':
        return '🔔 Ready for Pickup!';
      default:
        return status.toUpperCase();
    }
  };

  const getStatusVariant = (status: OrderStatus): 'teal' | 'gold' | 'purple' | 'info' => {
    switch (status) {
      case 'ready':
        return 'teal';
      case 'preparing':
        return 'gold';
      case 'accepted':
        return 'info';
      default:
        return 'purple';
    }
  };

  const addToCart = (itemId: string) => {
    setCart((prev) => ({
      ...prev,
      [itemId]: (prev[itemId] || 0) + 1,
    }));
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => {
      const updated = { ...prev };
      if (updated[itemId] > 1) {
        updated[itemId] -= 1;
      } else {
        delete updated[itemId];
      }
      return updated;
    });
  };

  const cartTotalItems = Object.values(cart).reduce((sum, qty) => sum + qty, 0);

  const cartSubtotal = Object.entries(cart).reduce((sum, [itemId, qty]) => {
    const item = foodItems.find((i) => i.id === itemId);
    return sum + (item ? item.price * qty : 0);
  }, 0);

  const handlePlaceOrder = async () => {
    if (cartTotalItems === 0 || !college || !profile) return;

    try {
      setSubmittingOrder(true);
      const itemsToOrder = Object.entries(cart).map(([itemId, quantity]) => ({
        itemId,
        quantity,
      }));

      const studentIdentifier = `${profile.rollNumber ? `Roll: ${profile.rollNumber}` : '3104'} · ${
        profile.division || 'Div A'
      }${profile.department ? ` · ${profile.department}` : ''}`;

      const newOrder = await DataService.createOrder({
        collegeId: college.id,
        foodCourtId: 'fc_jspm_main',
        studentUid: profile.uid,
        studentName: formatCleanDisplayName(profile.name, profile.email),
        studentIdentifier,
        items: itemsToOrder,
        paymentMethod: selectedPaymentMethod,
      });

      if (selectedPaymentMethod === 'UPI') {
        const upiResult = await PaymentService.initiateUpiPayment({
          orderId: newOrder.id,
          orderNumber: newOrder.orderNumber,
          collegeId: college.id,
          studentUid: profile.uid,
          amount: newOrder.total,
        });

        setUpiOrder(newOrder);
        setUpiTransactionId(upiResult.transactionId);
        setUpiUriString(upiResult.upiUri);
        setUpiPaymentState('pending');
        setUpiNotice(null);
        setCart({});
        setCartModalVisible(false);
        setUpiStatusModalVisible(true);

        const launchRes = await launchDirectUpiIntent(upiResult.upiUri, selectedUpiApp);
        if (!launchRes.launched) {
          setUpiNotice(launchRes.error || 'No UPI app found. Please use another payment method.');
        }
      } else {
        await PaymentService.initiateCashPayment(newOrder.id, college.id, profile.uid, newOrder.total);
        setConfirmedOrder(newOrder);
        setCart({});
        setCartModalVisible(false);
      }

      await loadMenuAndHistory();
    } catch (err: any) {
      alert(err?.message || 'Failed to place order');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleOpenUpiForExistingOrder = async (order: Order) => {
    try {
      const upiResult = await PaymentService.initiateUpiPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        collegeId: order.collegeId,
        studentUid: profile?.uid || order.studentUid,
        amount: order.total,
      });
      setUpiOrder(order);
      setUpiTransactionId(upiResult.transactionId);
      setUpiUriString(upiResult.upiUri);
      setUpiPaymentState('pending');
      setUpiNotice(null);
      setUpiStatusModalVisible(true);

      const launchRes = await launchDirectUpiIntent(upiResult.upiUri, selectedUpiApp);
      if (!launchRes.launched) {
        setUpiNotice(launchRes.error || 'No UPI app found. Please use another payment method.');
      }
    } catch (err: any) {
      alert(err?.message || 'Could not start UPI payment.');
    }
  };

  const handleRetryUpiIntent = async () => {
    if (!upiOrder) return;
    setUpiPaymentState('pending');
    setUpiNotice(null);
    await DataService.updateOrderPaymentStatus(upiOrder.id, 'pending', 'Retrying UPI Intent');
    const launchRes = await launchDirectUpiIntent(upiUriString, selectedUpiApp);
    if (!launchRes.launched) {
      setUpiNotice(launchRes.error || 'No UPI app found. Please use another payment method.');
    }
    await loadMenuAndHistory();
  };

  const handleManualConfirmUpiPayment = async () => {
    if (!upiOrder) return;
    try {
      setUpiConfirming(true);
      const res = await PaymentService.confirmManualUpiPayment(upiOrder.id, upiTransactionId);
      if (res.success) {
        setUpiPaymentState('success');
        setUpiNotice(null);
      } else {
        setUpiPaymentState('failed');
        setUpiNotice(res.message);
      }
      await loadMenuAndHistory();
    } catch (err: any) {
      setUpiPaymentState('failed');
      setUpiNotice(err?.message || 'Could not confirm payment.');
    } finally {
      setUpiConfirming(false);
    }
  };

  const handleMarkUpiFailed = async () => {
    if (!upiOrder) return;
    await PaymentService.markUpiPaymentFailed(upiOrder.id);
    setUpiPaymentState('failed');
    setUpiNotice('Payment marked as failed. You can retry UPI or switch to Cash on Delivery.');
    await loadMenuAndHistory();
  };

  const handleSwitchUpiToCash = async () => {
    if (!upiOrder) return;
    const updated = await DataService.switchOrderPaymentToCash(upiOrder.id);
    setUpiStatusModalVisible(false);
    setConfirmedOrder(updated);
    await loadMenuAndHistory();
  };

  const handleCancelOrder = (orderId: string) => {
    const doCancel = async () => {
      try {
        await DataService.cancelOrder(orderId, 'Cancelled by student (mistaken order)', profile?.uid);
        await loadMenuAndHistory();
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

  const stalls = [
    'All Stalls',
    ...Array.from(new Set(foodItems.map((i) => i.stallName).filter(Boolean) as string[])),
  ];

  const displayedItems = foodItems.filter((item) => {
    if (activeCategory !== 'All' && item.category.toLowerCase() !== activeCategory.toLowerCase()) {
      return false;
    }
    if (selectedStall !== 'All Stalls' && item.stallName !== selectedStall) {
      return false;
    }
    if (dietFilter === 'veg' && !item.isVeg) return false;
    if (dietFilter === 'non-veg' && item.isVeg) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchDesc = item.description?.toLowerCase().includes(q);
      const matchStall = item.stallName?.toLowerCase().includes(q);
      if (!matchName && !matchDesc && !matchStall) return false;
    }
    return true;
  });

  const getItemIcon = (cat: string, name: string) => {
    const n = name.toLowerCase();
    const c = cat.toLowerCase();
    if (
      c.includes('drink') ||
      n.includes('coffee') ||
      n.includes('tea') ||
      n.includes('shake') ||
      n.includes('juice') ||
      n.includes('soda') ||
      n.includes('lassi') ||
      n.includes('sarbat') ||
      n.includes('taak') ||
      n.includes('panhe')
    ) {
      return 'cafe';
    }
    if (
      c.includes('south') ||
      n.includes('dosa') ||
      n.includes('idli') ||
      n.includes('uttapa') ||
      n.includes('vada sambar')
    ) {
      return 'sunny-outline';
    }
    if (
      c.includes('chinese') ||
      n.includes('noodle') ||
      n.includes('manchurian') ||
      n.includes('soup') ||
      n.includes('chilli') ||
      n.includes('crispy')
    ) {
      return 'flame-outline';
    }
    if (
      c.includes('paratha') ||
      c.includes('roll') ||
      n.includes('paratha') ||
      n.includes('roll') ||
      n.includes('momo') ||
      n.includes('dhapata')
    ) {
      return 'layers-outline';
    }
    if (
      c.includes('burger') ||
      n.includes('burger') ||
      n.includes('pizza') ||
      n.includes('fries') ||
      n.includes('maggi') ||
      n.includes('sandwich') ||
      n.includes('toast')
    ) {
      return 'fast-food';
    }
    if (
      c.includes('meal') ||
      n.includes('thali') ||
      n.includes('rice') ||
      n.includes('biryani') ||
      n.includes('chole') ||
      n.includes('paneer') ||
      n.includes('chicken') ||
      n.includes('misal') ||
      n.includes('pithla')
    ) {
      return 'restaurant';
    }
    return 'nutrition-outline';
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'Popular': return 'trending-up';
      case 'Quick Bites': return 'flash';
      case 'Drinks': return 'wine';
      case 'Meals': return 'restaurant';
      default: return 'grid';
    }
  };

  return (
    <View style={styles.safeContainer}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
      >
        {/* HEADER */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandSubtitle}>CAMPUS CONNECT CANTEEN</Text>
            <Text style={styles.screenHeading}>Today's menu</Text>
            <View style={styles.ownerHeaderBadge}>
              <Ionicons name="restaurant-outline" size={13} color={glass.purple} />
              <Text style={styles.ownerHeaderBadgeText}>
                JSPM Food Court • Owner:{' '}
                <Text style={{ color: glass.purple, fontWeight: glass.fontWeight.extrabold }}>
                  Suresh Patil
                </Text>
              </Text>
            </View>
          </View>
          <View style={styles.headerRightActions}>
            {cartTotalItems > 0 && (
              <Pressable
                style={styles.headerCartBtn}
                onPress={() => setCartModalVisible(true)}
              >
                <View style={styles.headerCartIcon}>
                  <Ionicons name="cart" size={15} color="#FFFFFF" />
                </View>
                <Text style={styles.headerCartBtnText}>
                  {cartTotalItems} · ₹{cartSubtotal}
                </Text>
              </Pressable>
            )}
            <Pressable
              style={styles.historyBtn}
              onPress={() => setShowHistoryModal(true)}
            >
              <Ionicons name="receipt-outline" size={16} color={glass.purple} />
              <Text style={styles.historyBtnText}>Orders</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.screenSub}>
          Order fresh food from your favorite campus stalls ahead, avoid lines, and pick up easily.
        </Text>

        {/* ACTIVE ORDER LIVE TRACKER BANNER */}
        {activeOrders.length > 0 && (
          <GlassCard variant="elevated" style={styles.activeOrderBanner}>
            <View style={styles.activeOrderHeader}>
              <View style={styles.activeOrderHeaderLeft}>
                <View style={styles.activeOrderPulse} />
                <Text style={styles.activeOrderHeading}>LIVE ORDER IN PROGRESS</Text>
              </View>
              <GlassBadge variant={getStatusVariant(activeOrders[0].orderStatus)} size="md">
                {getStatusLabel(activeOrders[0].orderStatus)}
              </GlassBadge>
            </View>

            <View style={styles.activeOrderBody}>
              <View style={styles.activeOrderMainRow}>
                <View style={{ flex: 1, paddingRight: glass.space.md }}>
                  <Text style={styles.activeOrderNumber}>{activeOrders[0].orderNumber}</Text>
                  <Text style={styles.activeOrderOwnerText}>
                    JSPM Canteen • Owner:{' '}
                    <Text style={{ color: glass.text, fontWeight: glass.fontWeight.bold }}>
                      Suresh Patil
                    </Text>
                  </Text>
                  <Text style={styles.activeOrderItemsSummary} numberOfLines={1}>
                    {activeOrders[0].items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </Text>
                </View>

                <View style={styles.activeOtpCard}>
                  <Text style={styles.activeOtpLabel}>PICKUP OTP</Text>
                  <Text style={styles.activeOtpCode}>{activeOrders[0].pickupOtp}</Text>
                </View>
              </View>

              {/* PAYMENT STATUS */}
              <View style={styles.activePaymentRow}>
                <View style={styles.activePaymentInfo}>
                  <Text style={styles.activePaymentTotal}>Total: ₹{activeOrders[0].total}</Text>
                  <Text style={styles.activePaymentMethodText}>
                    {activeOrders[0].paymentMethod === 'UPI'
                      ? activeOrders[0].paymentStatus === 'paid'
                        ? '✅ Paid via Direct UPI'
                        : activeOrders[0].paymentStatus === 'failed'
                        ? '❌ UPI Payment Failed'
                        : '⏳ UPI Payment Pending'
                      : '💵 Cash on Delivery (Pay at counter)'}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  {activeOrders[0].paymentMethod === 'UPI' &&
                    activeOrders[0].paymentStatus !== 'paid' && (
                      <GlassButton
                        variant="primary"
                        size="sm"
                        leftIcon={<Ionicons name="flash" size={13} color="#FFFFFF" />}
                        onPress={() => handleOpenUpiForExistingOrder(activeOrders[0])}
                      >
                        {activeOrders[0].paymentStatus === 'failed' ? 'Retry UPI' : 'Complete UPI'}
                      </GlassButton>
                    )}
                  {(activeOrders[0].orderStatus === 'placed' || activeOrders[0].orderStatus === 'accepted') && (
                    <GlassButton
                      variant="danger"
                      size="sm"
                      leftIcon={<Ionicons name="close-circle-outline" size={14} color="#fff" />}
                      onPress={() => handleCancelOrder(activeOrders[0].id)}
                    >
                      Cancel Order
                    </GlassButton>
                  )}
                </View>
              </View>
            </View>
          </GlassCard>
        )}

        {/* SEARCH BAR */}
        <View style={styles.searchBarContainer}>
          <Ionicons name="search-outline" size={18} color={glass.textMuted} style={styles.searchIcon} />
          <TextInput
            placeholder="Search dishes, stalls (e.g. Misal, Dosa, Twisto, Momos)..."
            placeholderTextColor={glass.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: glass.text }]}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
              <Ionicons name="close-circle" size={18} color={glass.textMuted} />
            </Pressable>
          )}
        </View>

        {/* STALLS FILTER PILLS */}
        <View style={{ marginBottom: 6 }}>
          <Text style={styles.filterSectionTitle}>CAMPUS FOOD STALLS</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stallScroll}
          style={styles.stallScrollView}
        >
          {stalls.map((stall) => {
            const isActive = selectedStall === stall;
            return (
              <GlassPill
                key={stall}
                selected={isActive}
                variant="teal"
                onPress={() => setSelectedStall(stall)}
                style={styles.stallPill}
              >
                {stall}
              </GlassPill>
            );
          })}
        </ScrollView>

        {/* CATEGORY & DIET FILTER ROW */}
        <View style={styles.categoryHeaderRow}>
          <Text style={styles.filterSectionTitle}>CATEGORIES</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={() => setDietFilter('all')}
              style={[styles.dietChip, dietFilter === 'all' && styles.dietChipActive]}
            >
              <Text style={[styles.dietChipText, dietFilter === 'all' && styles.dietChipTextActive]}>All</Text>
            </Pressable>
            <Pressable
              onPress={() => setDietFilter('veg')}
              style={[styles.dietChip, dietFilter === 'veg' && styles.dietChipActiveVeg]}
            >
              <Text style={[styles.dietChipText, dietFilter === 'veg' && { color: glass.teal, fontWeight: '700' }]}>🟢 Veg</Text>
            </Pressable>
            <Pressable
              onPress={() => setDietFilter('non-veg')}
              style={[styles.dietChip, dietFilter === 'non-veg' && styles.dietChipActiveNonVeg]}
            >
              <Text style={[styles.dietChipText, dietFilter === 'non-veg' && { color: glass.danger, fontWeight: '700' }]}>🔴 Non-Veg</Text>
            </Pressable>
          </View>
        </View>

        {/* CATEGORY PILLS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
          style={styles.categoryScrollView}
        >
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <GlassPill
                key={cat}
                selected={isActive}
                variant="purple"
                onPress={() => setActiveCategory(cat)}
                style={styles.categoryPill}
              >
                {cat}
              </GlassPill>
            );
          })}
        </ScrollView>

        {/* RESULTS COUNT */}
        <View style={styles.resultsCountRow}>
          <Text style={styles.resultsCountText}>
            Showing {displayedItems.length} item{displayedItems.length !== 1 ? 's' : ''}
            {selectedStall !== 'All Stalls' ? ` from ${selectedStall}` : ''}
          </Text>
        </View>

        {/* MENU LIST */}
        <View style={styles.menuList}>
          {displayedItems.length === 0 ? (
            <GlassCard variant="flat" style={{ padding: 24, alignItems: 'center' }}>
              <Ionicons name="restaurant-outline" size={36} color={glass.textMuted} style={{ marginBottom: 8 }} />
              <Text style={{ color: glass.text, fontSize: 16, fontWeight: '700', marginBottom: 4 }}>No items found</Text>
              <Text style={{ color: glass.textMuted, fontSize: 13, textAlign: 'center' }}>
                Try adjusting your search query, stall selection, or diet preference.
              </Text>
            </GlassCard>
          ) : (
            displayedItems.map((item) => {
              const qtyInCart = cart[item.id] || 0;
              return (
                <GlassCard
                  key={item.id}
                  variant="interactive"
                  style={[styles.foodCard, { backgroundColor: glass.bgCard, borderColor: glass.border }]}
                >
                  <View style={[styles.foodIconBox, { backgroundColor: glass.purpleDim }]}>
                    <Ionicons
                      name={getItemIcon(item.category, item.name)}
                      size={28}
                      color={glass.purple}
                    />
                  </View>

                  <View style={styles.foodInfo}>
                    <View style={styles.foodBadgesRow}>
                      {item.stallName && (
                        <GlassBadge variant="teal" size="xs">
                          {item.stallName}
                        </GlassBadge>
                      )}
                      <GlassBadge variant={item.isVeg ? 'teal' : 'danger'} size="xs">
                        {item.isVeg ? '🟢 VEG' : '🔴 NON-VEG'}
                      </GlassBadge>
                      <GlassBadge variant="purple" size="xs">
                        {item.prepTimeMinutes} min
                      </GlassBadge>
                    </View>

                    <Text style={styles.foodName}>{item.name}</Text>

                    <View style={styles.foodBottomRow}>
                      <Text style={styles.foodPrice}>₹{item.price}</Text>

                      {qtyInCart > 0 ? (
                        <View style={styles.stepperBox}>
                          <Pressable
                            style={styles.stepperBtn}
                            onPress={() => removeFromCart(item.id)}
                          >
                            <Ionicons name="remove" size={14} color="#FFFFFF" />
                          </Pressable>
                          <Text style={styles.stepperQty}>{qtyInCart}</Text>
                          <Pressable
                            style={styles.stepperBtn}
                            onPress={() => addToCart(item.id)}
                          >
                            <Ionicons name="add" size={14} color="#FFFFFF" />
                          </Pressable>
                        </View>
                      ) : (
                        <GlassButton
                          variant="primary"
                          size="sm"
                          onPress={() => addToCart(item.id)}
                          style={styles.addBtn}
                        >
                          + Add
                        </GlassButton>
                      )}
                    </View>
                  </View>
                </GlassCard>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* FLOATING CART BAR */}
      {cartTotalItems > 0 && !cartModalVisible && !upiStatusModalVisible && !confirmedOrder && !showHistoryModal && (
        <View style={styles.floatingCartContainer}>
          <Pressable
            style={styles.floatingCartBar}
            onPress={() => setCartModalVisible(true)}
          >
            <View style={styles.cartBarLeft}>
              <View style={styles.cartCountCircle}>
                <Text style={styles.cartCountText}>{cartTotalItems}</Text>
              </View>
              <Text style={styles.cartBarSummary}>
                {cartTotalItems} item{cartTotalItems > 1 ? 's' : ''} · ₹{cartSubtotal}
              </Text>
            </View>

            <View style={styles.cartBarRight}>
              <Text style={styles.viewCartText}>View Cart</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </View>
          </Pressable>
        </View>
      )}

      {/* CART & CHECKOUT MODAL */}
      <GlassModal
        visible={cartModalVisible}
        onClose={() => setCartModalVisible(false)}
        size="lg"
      >
        <View style={styles.cartModalContainer}>
          <View style={styles.cartModalHeader}>
            <View>
              <Text style={styles.cartModalTitle}>Your Order</Text>
              <Text style={styles.cartModalSub}>
                JSPM Food Court • Cash on Delivery or Direct UPI
              </Text>
            </View>
            <Pressable
              style={styles.closeCartBtn}
              onPress={() => setCartModalVisible(false)}
            >
              <Ionicons name="close" size={24} color={glass.text} />
            </Pressable>
          </View>

          <ScrollView style={styles.cartItemsScroll}>
            {Object.entries(cart).map(([itemId, qty]) => {
              const item = foodItems.find((i) => i.id === itemId);
              if (!item) return null;
              return (
                <View key={itemId} style={styles.cartItemRow}>
                  <View style={styles.cartItemDetails}>
                    <Text style={styles.cartItemName}>{item.name}</Text>
                    <Text style={styles.cartItemPrice}>
                      ₹{item.price} × {qty} = ₹{item.price * qty}
                    </Text>
                  </View>

                  <View style={styles.cartStepper}>
                    <Pressable
                      style={styles.cartStepperBtn}
                      onPress={() => removeFromCart(itemId)}
                    >
                      <Ionicons name="remove" size={14} color={glass.text} />
                    </Pressable>
                    <Text style={styles.cartStepperCount}>{qty}</Text>
                    <Pressable
                      style={styles.cartStepperBtn}
                      onPress={() => addToCart(itemId)}
                    >
                      <Ionicons name="add" size={14} color={glass.text} />
                    </Pressable>
                  </View>
                </View>
              );
            })}

            {/* PAYMENT METHOD SELECTOR */}
            <View style={styles.paymentSection}>
              <Text style={styles.paymentSectionTitle}>Select Payment Method</Text>

              <View style={styles.paymentOptionsRow}>
                <Pressable
                  style={[
                    styles.paymentOptionCard,
                    selectedPaymentMethod === 'CASH' && styles.activePaymentOption,
                  ]}
                  onPress={() => setSelectedPaymentMethod('CASH')}
                >
                  <Ionicons
                    name="cash-outline"
                    size={24}
                    color={selectedPaymentMethod === 'CASH' ? glass.purple : glass.textMuted}
                  />
                  <Text
                    style={[
                      styles.paymentOptionName,
                      selectedPaymentMethod === 'CASH' && styles.activePaymentText,
                    ]}
                  >
                    Cash on Delivery
                  </Text>
                  <Text style={styles.paymentOptionDesc}>
                    Pay cash at counter on pickup
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.paymentOptionCard,
                    selectedPaymentMethod === 'UPI' && styles.activePaymentOption,
                  ]}
                  onPress={() => setSelectedPaymentMethod('UPI')}
                >
                  <Ionicons
                    name="qr-code-outline"
                    size={24}
                    color={selectedPaymentMethod === 'UPI' ? glass.purple : glass.textMuted}
                  />
                  <Text
                    style={[
                      styles.paymentOptionName,
                      selectedPaymentMethod === 'UPI' && styles.activePaymentText,
                    ]}
                  >
                    Online Payment (UPI)
                  </Text>
                  <Text style={styles.paymentOptionDesc}>
                    Direct UPI Intent • Zero fee
                  </Text>
                </Pressable>
              </View>

              {selectedPaymentMethod === 'UPI' && (
                <View style={styles.upiAppsSection}>
                  <Text style={styles.upiAppsTitle}>Choose UPI App</Text>
                  <View style={styles.upiAppsGrid}>
                    {(
                      [
                        { id: 'gpay', label: 'Google Pay', icon: 'logo-google' },
                        { id: 'phonepe', label: 'PhonePe', icon: 'phone-portrait-outline' },
                        { id: 'paytm', label: 'Paytm', icon: 'wallet-outline' },
                        { id: 'other', label: 'Other UPI Apps', icon: 'apps-outline' },
                      ] as const
                    ).map((app) => {
                      const active = selectedUpiApp === app.id;
                      return (
                        <Pressable
                          key={app.id}
                          style={[styles.upiAppChip, active && styles.upiAppChipActive]}
                          onPress={() => setSelectedUpiApp(app.id)}
                        >
                          <Ionicons
                            name={app.icon}
                            size={16}
                            color={active ? glass.purple : glass.textMuted}
                          />
                          <Text
                            style={[
                              styles.upiAppChipText,
                              active && styles.upiAppChipTextActive,
                            ]}
                          >
                            {app.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              <GlassView variant="default" style={styles.billBreakdown}>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Item Subtotal</Text>
                  <Text style={styles.billValue}>₹{cartSubtotal}</Text>
                </View>
                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>Convenience & Tax</Text>
                  <Text style={styles.billValue}>₹0</Text>
                </View>
                <View style={[styles.billRow, styles.billRowTotal]}>
                  <Text style={styles.billTotalLabel}>Total to Pay</Text>
                  <Text style={styles.billTotalValue}>₹{cartSubtotal}</Text>
                </View>
              </GlassView>
            </View>
          </ScrollView>

          {/* CHECKOUT BUTTON */}
          <View style={styles.checkoutFooter}>
            <GlassButton
              variant="primary"
              size="lg"
              onPress={handlePlaceOrder}
              disabled={submittingOrder}
              style={styles.checkoutBtn}
            >
              {submittingOrder ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.checkoutBtnText}>
                  {selectedPaymentMethod === 'UPI'
                    ? `Pay Now • ₹${cartSubtotal}`
                    : `Place Order • ₹${cartSubtotal}`}
                </Text>
              )}
            </GlassButton>
          </View>
        </View>
      </GlassModal>

      {/* DIRECT UPI PAYMENT STATUS SCREEN */}
      <GlassModal
        visible={upiStatusModalVisible}
        onClose={() => setUpiStatusModalVisible(false)}
        size="md"
      >
        {upiOrder && (
          <View style={styles.confirmCard}>
            <View
              style={[
                styles.upiStatusBadge,
                upiPaymentState === 'success'
                  ? styles.upiStatusSuccessBadge
                  : upiPaymentState === 'failed'
                  ? styles.upiStatusFailedBadge
                  : styles.upiStatusPendingBadge,
              ]}
            >
              <Ionicons
                name={
                  upiPaymentState === 'success'
                    ? 'checkmark-circle'
                    : upiPaymentState === 'failed'
                    ? 'close-circle'
                    : 'time'
                }
                size={18}
                color={
                  upiPaymentState === 'success'
                    ? glass.teal
                    : upiPaymentState === 'failed'
                    ? glass.danger
                    : glass.gold
                }
              />
              <Text
                style={[
                  styles.upiStatusBadgeText,
                  {
                    color:
                      upiPaymentState === 'success'
                        ? glass.teal
                        : upiPaymentState === 'failed'
                        ? glass.danger
                        : glass.gold,
                  },
                ]}
              >
                {upiPaymentState === 'success'
                  ? 'Payment Successful'
                  : upiPaymentState === 'failed'
                  ? 'Payment Failed'
                  : 'Payment Pending'}
              </Text>
            </View>

            <Text style={styles.confirmTitle}>
              {upiPaymentState === 'success'
                ? 'UPI Payment Confirmed!'
                : upiPaymentState === 'failed'
                ? 'UPI Payment Not Completed'
                : 'Complete Your UPI Payment'}
            </Text>
            <Text style={styles.upiAmountText}>
              {upiOrder.orderNumber} • ₹{upiOrder.total}
            </Text>

            <GlassView variant="default" style={styles.upiBankCard}>
              <Text style={styles.upiBankName}>{CANTEEN_RECEIVER_NAME}</Text>
              <Text style={styles.upiBankDetail}>
                UPI ID: <Text style={{ color: glass.purple, fontWeight: '700' }}>{CANTEEN_UPI_ID}</Text>
              </Text>
              <Text style={styles.upiBankDetail}>
                Txn Ref: <Text style={{ color: glass.text }}>{upiTransactionId}</Text>
              </Text>
            </GlassView>

            {upiNotice && (
              <View style={styles.upiNoticeBox}>
                <Ionicons name="alert-circle-outline" size={16} color={glass.gold} />
                <Text style={styles.upiNoticeText}>{upiNotice}</Text>
              </View>
            )}

            {upiPaymentState === 'pending' && (
              <View style={{ width: '100%', gap: 10, marginTop: 12 }}>
                <Text style={styles.upiManualNote}>
                  Payment stays Pending until you confirm after completing payment in your UPI app.
                </Text>

                <GlassButton
                  variant="primary"
                  size="md"
                  onPress={handleManualConfirmUpiPayment}
                  disabled={upiConfirming}
                >
                  {upiConfirming ? 'Confirming...' : 'I have completed payment'}
                </GlassButton>

                <GlassButton variant="secondary" size="md" onPress={handleRetryUpiIntent}>
                  Open UPI App Again
                </GlassButton>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <GlassButton
                    variant="ghost"
                    size="sm"
                    onPress={handleSwitchUpiToCash}
                    style={{ flex: 1 }}
                  >
                    Cash on Delivery
                  </GlassButton>
                  <GlassButton
                    variant="danger"
                    size="sm"
                    onPress={handleMarkUpiFailed}
                    style={{ flex: 1 }}
                  >
                    Mark Failed
                  </GlassButton>
                </View>
              </View>
            )}

            {upiPaymentState === 'success' && (
              <View style={{ width: '100%', alignItems: 'center', marginTop: 12, gap: 12 }}>
                <GlassView variant="default" style={styles.confirmOtpBox}>
                  <Text style={styles.confirmOtpLabel}>YOUR 4-DIGIT PICKUP OTP</Text>
                  <Text style={styles.confirmOtpCode}>{upiOrder.pickupOtp}</Text>
                </GlassView>

                <GlassButton
                  variant="primary"
                  size="md"
                  onPress={() => setUpiStatusModalVisible(false)}
                  style={{ width: '100%' }}
                >
                  View & Track on Menu
                </GlassButton>
              </View>
            )}

            {upiPaymentState === 'failed' && (
              <View style={{ width: '100%', gap: 10, marginTop: 12 }}>
                <GlassButton variant="primary" size="md" onPress={handleRetryUpiIntent}>
                  Retry UPI Payment
                </GlassButton>
                <GlassButton variant="secondary" size="md" onPress={handleSwitchUpiToCash}>
                  Use Cash on Delivery Instead
                </GlassButton>
                <GlassButton
                  variant="ghost"
                  size="sm"
                  onPress={() => setUpiStatusModalVisible(false)}
                >
                  Close
                </GlassButton>
              </View>
            )}
          </View>
        )}
      </GlassModal>

      {/* CONFIRMED ORDER & OTP DIALOG */}
      <GlassModal
        visible={!!confirmedOrder}
        onClose={() => setConfirmedOrder(null)}
        size="md"
      >
        {confirmedOrder && (
          <View style={styles.confirmCard}>
            <View style={styles.confirmCheckCircle}>
              <Ionicons name="checkmark" size={32} color="#FFFFFF" />
            </View>

            <Text style={styles.confirmTitle}>Order Placed Successfully!</Text>
            <Text style={styles.confirmOrderNumber}>{confirmedOrder.orderNumber}</Text>

            <View style={styles.confirmOutletBox}>
              <Ionicons name="restaurant-outline" size={14} color={glass.purple} />
              <Text style={styles.confirmOutletText}>
                JSPM Food Court • Owner:{' '}
                <Text style={{ fontWeight: glass.fontWeight.extrabold, color: glass.purple }}>
                  Suresh Patil
                </Text>
              </Text>
            </View>

            <Text style={styles.confirmDesc}>
              Your order is sent to the canteen! Pay ₹{confirmedOrder.total} cash at the counter to collect your food.
            </Text>

            <GlassView variant="default" style={styles.confirmOtpBox}>
              <Text style={styles.confirmOtpLabel}>YOUR 4-DIGIT PICKUP OTP</Text>
              <Text style={styles.confirmOtpCode}>{confirmedOrder.pickupOtp}</Text>
            </GlassView>

            <GlassView
              variant="default"
              style={[styles.confirmPaymentPill, styles.confirmPaymentCash]}
            >
              <Text style={[styles.confirmPaymentPillText, styles.confirmPaymentCashText]}>
                💵 Cash at Counter: ₹{confirmedOrder.total}
              </Text>
            </GlassView>

            <GlassButton
              variant="primary"
              size="md"
              onPress={() => setConfirmedOrder(null)}
              style={styles.doneBtn}
            >
              View & Track on Menu
            </GlassButton>
          </View>
        )}
      </GlassModal>

      {/* ORDER HISTORY MODAL */}
      <GlassModal
        visible={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        size="lg"
      >
        <View style={styles.cartModalContainer}>
          <View style={styles.cartModalHeader}>
            <View>
              <Text style={styles.cartModalTitle}>Order History</Text>
              <Text style={styles.cartModalSub}>Past Canteen Orders & Receipts</Text>
            </View>
            <Pressable
              style={styles.closeCartBtn}
              onPress={() => setShowHistoryModal(false)}
            >
              <Ionicons name="close" size={24} color={glass.text} />
            </Pressable>
          </View>

          <ScrollView style={styles.cartItemsScroll}>
            {myOrders.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: glass.space.xl }}>
                <Text style={{ color: glass.textMuted }}>No previous orders found.</Text>
              </View>
            ) : (
              myOrders.map((ord) => (
                <GlassCard key={ord.id} variant="default" style={styles.historyCard}>
                  <View style={styles.historyTop}>
                    <Text style={styles.historyOrderNum}>{ord.orderNumber}</Text>
                    <GlassBadge variant={getStatusVariant(ord.orderStatus)} size="sm">
                      {ord.orderStatus.toUpperCase()}
                    </GlassBadge>
                  </View>

                  <Text style={styles.historyItemsText}>
                    {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </Text>

                  <View style={styles.historyBottom}>
                    <Text style={styles.historyTotal}>Total: ₹{ord.total}</Text>
                    <Text style={styles.historyPayText}>
                      {ord.paymentMethod} • {ord.paymentStatus.toUpperCase()}
                    </Text>
                  </View>

                  {ord.pickupOtp && (
                    <View style={styles.historyOtpRow}>
                      <Text style={styles.historyOtpLabel}>Pickup OTP: </Text>
                      <Text style={styles.historyOtpValue}>{ord.pickupOtp}</Text>
                    </View>
                  )}
                </GlassCard>
              ))
            )}
          </ScrollView>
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
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: glass.space.md,
    paddingTop: 54,
    paddingBottom: 210,
    maxWidth: glass.maxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.sm,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.sm,
  },
  headerCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
    backgroundColor: glass.purpleBright,
    paddingHorizontal: glass.space.sm,
    paddingVertical: glass.space.xs,
    borderRadius: glass.radius.md,
  },
  headerCartIcon: {
    width: 28,
    height: 28,
    borderRadius: glass.radius.circle,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCartBtnText: {
    color: '#FFFFFF',
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.extrabold,
  },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
    backgroundColor: glass.bgCard,
    paddingHorizontal: glass.space.sm,
    paddingVertical: glass.space.xs,
    borderRadius: glass.radius.md,
    borderWidth: 1,
    borderColor: glass.border,
  },
  historyBtnText: {
    color: glass.purple,
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.bold,
  },
  brandSubtitle: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 1.2,
    marginBottom: glass.space.xs,
  },
  screenHeading: {
    fontSize: glass.fontSize.display,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    letterSpacing: -0.5,
  },
  screenSub: {
    fontSize: glass.fontSize.md,
    color: glass.textMuted,
    marginTop: glass.space.sm,
    marginBottom: glass.space.lg,
  },
  ownerHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
    marginTop: glass.space.sm,
    backgroundColor: glass.purpleDim,
    paddingHorizontal: glass.space.sm,
    paddingVertical: glass.space.xs,
    borderRadius: glass.radius.sm,
    alignSelf: 'flex-start',
  },
  ownerHeaderBadgeText: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.semibold,
    color: glass.textMuted,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: glass.bgCard,
    borderRadius: glass.radius.lg,
    borderWidth: 1,
    borderColor: glass.border,
    paddingHorizontal: glass.space.md,
    marginBottom: glass.space.md,
    height: 46,
  },
  searchIcon: {
    marginRight: glass.space.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: glass.fontSize.sm,
    height: '100%',
  },
  stallScrollView: {
    marginBottom: glass.space.md,
  },
  stallScroll: {
    gap: glass.space.xs,
    paddingRight: glass.space.md,
  },
  stallPill: {
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.xs,
  },
  filterSectionTitle: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.textMuted,
    letterSpacing: 0.5,
  },
  categoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: glass.space.xs,
  },
  dietChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: glass.radius.sm,
    backgroundColor: glass.bgCard,
    borderWidth: 1,
    borderColor: glass.border,
  },
  dietChipActive: {
    borderColor: glass.purple,
    backgroundColor: glass.purpleDim,
  },
  dietChipActiveVeg: {
    borderColor: glass.teal,
    backgroundColor: glass.tealDim,
  },
  dietChipActiveNonVeg: {
    borderColor: glass.danger,
    backgroundColor: glass.dangerDim,
  },
  dietChipText: {
    fontSize: 11,
    color: glass.textMuted,
    fontWeight: '600',
  },
  dietChipTextActive: {
    color: glass.purple,
    fontWeight: '700',
  },
  categoryScrollView: {
    marginBottom: glass.space.sm,
  },
  categoryScroll: {
    gap: glass.space.sm,
    paddingRight: glass.space.md,
  },
  categoryPill: {
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.xs,
  },
  resultsCountRow: {
    marginBottom: glass.space.sm,
    paddingHorizontal: 2,
  },
  resultsCountText: {
    fontSize: glass.fontSize.xs,
    color: glass.textMuted,
    fontWeight: '600',
  },
  foodBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  menuList: {
    gap: glass.space.md,
  },
  foodCard: {
    flexDirection: 'row',
    borderRadius: glass.radius.xl,
    padding: glass.space.md,
    gap: glass.space.md,
    borderWidth: 1,
  },
  foodIconBox: {
    width: 68,
    height: 68,
    borderRadius: glass.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodInfo: {
    flex: 1,
  },
  prepBadge: {
    marginBottom: glass.space.sm,
    alignSelf: 'flex-start',
  },
  foodName: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.xs,
  },
  foodDesc: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    lineHeight: glass.lineHeight.normal * glass.fontSize.sm,
    marginBottom: glass.space.md,
  },
  foodBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  foodPrice: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  addBtn: {
    minWidth: 80,
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: glass.purpleBright,
    borderRadius: glass.radius.md,
    paddingHorizontal: glass.space.xs,
    paddingVertical: glass.space.xs,
    gap: glass.space.sm,
  },
  stepperBtn: {
    padding: glass.space.xs,
  },
  stepperQty: {
    color: '#FFFFFF',
    fontWeight: glass.fontWeight.extrabold,
    fontSize: glass.fontSize.md,
  },
  floatingCartContainer: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 128 : 110,
    left: glass.space.md,
    right: glass.space.md,
    alignItems: 'center',
    zIndex: glass.zIndex.floating,
  },
  floatingCartBar: {
    width: '100%',
    maxWidth: 500,
    backgroundColor: glass.purpleBright,
    borderRadius: glass.radius.xl,
    paddingVertical: glass.space.md,
    paddingHorizontal: glass.space.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...glass.btnShadow,
  },
  cartBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.sm,
  },
  cartCountCircle: {
    width: 26,
    height: 26,
    borderRadius: glass.radius.circle,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartCountText: {
    color: glass.purpleBright,
    fontWeight: glass.fontWeight.extrabold,
    fontSize: glass.fontSize.sm,
  },
  cartBarSummary: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: '#FFFFFF',
  },
  cartBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
  },
  viewCartText: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: '#FFFFFF',
  },
  cartModalContainer: {
    flex: 1,
    backgroundColor: glass.bg,
  },
  cartModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: glass.space.md,
    paddingTop: glass.space.lg,
    borderBottomWidth: 1,
    borderBottomColor: glass.border,
  },
  cartModalTitle: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  cartModalSub: {
    fontSize: glass.fontSize.sm,
    color: glass.purple,
    marginTop: glass.space.xs,
    fontWeight: glass.fontWeight.semibold,
  },
  closeCartBtn: {
    width: 36,
    height: 36,
    borderRadius: glass.radius.circle,
    backgroundColor: glass.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartItemsScroll: {
    flex: 1,
    padding: glass.space.md,
  },
  cartItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: glass.space.md,
    borderBottomWidth: 1,
    borderBottomColor: glass.borderSubtle,
  },
  cartItemDetails: {
    flex: 1,
  },
  cartItemName: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.bold,
    color: glass.text,
    marginBottom: glass.space.xs,
  },
  cartItemPrice: {
    fontSize: glass.fontSize.sm,
    color: glass.purple,
    fontWeight: glass.fontWeight.semibold,
  },
  cartStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: glass.bgCard,
    borderRadius: glass.radius.md,
    paddingHorizontal: glass.space.xs,
    paddingVertical: glass.space.xs,
    gap: glass.space.sm,
  },
  cartStepperBtn: {
    padding: glass.space.xs,
  },
  cartStepperCount: {
    color: glass.text,
    fontWeight: glass.fontWeight.bold,
    fontSize: glass.fontSize.md,
  },
  paymentSection: {
    marginTop: glass.space.xl,
    marginBottom: glass.space.xl,
  },
  paymentSectionTitle: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.md,
  },
  paymentOptionsRow: {
    flexDirection: 'row',
    gap: glass.space.md,
    marginBottom: glass.space.xl,
  },
  paymentOptionCard: {
    flex: 1,
    backgroundColor: glass.bgCard,
    borderRadius: glass.radius.lg,
    padding: glass.space.md,
    borderWidth: 1,
    borderColor: glass.border,
    alignItems: 'center',
  },
  activePaymentOption: {
    borderColor: glass.purple,
    backgroundColor: glass.purpleDim,
  },
  paymentOptionName: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginTop: glass.space.sm,
  },
  activePaymentText: {
    color: glass.purple,
  },
  paymentOptionDesc: {
    fontSize: glass.fontSize.xs,
    color: glass.textMuted,
    marginTop: glass.space.xs,
    textAlign: 'center',
  },
  upiAppsSection: {
    marginBottom: glass.space.lg,
  },
  upiAppsTitle: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.bold,
    color: glass.textSub,
    marginBottom: glass.space.sm,
  },
  upiAppsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: glass.space.sm,
  },
  upiAppChip: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: glass.radius.md,
    backgroundColor: glass.bgCard,
    borderWidth: 1,
    borderColor: glass.border,
  },
  upiAppChipActive: {
    borderColor: glass.purple,
    backgroundColor: glass.purpleDim,
  },
  upiAppChipText: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.semibold,
    color: glass.textMuted,
  },
  upiAppChipTextActive: {
    color: glass.purple,
    fontWeight: glass.fontWeight.bold,
  },
  upiStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: glass.radius.pill,
    borderWidth: 1,
    marginBottom: glass.space.md,
  },
  upiStatusPendingBadge: {
    backgroundColor: glass.warningDim,
    borderColor: glass.warningBorder,
  },
  upiStatusSuccessBadge: {
    backgroundColor: glass.tealDim,
    borderColor: glass.successBorder,
  },
  upiStatusFailedBadge: {
    backgroundColor: glass.dangerDim,
    borderColor: glass.dangerBorder,
  },
  upiStatusBadgeText: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  upiNoticeBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: glass.radius.md,
    backgroundColor: glass.warningDim,
    borderWidth: 1,
    borderColor: glass.warningBorder,
    marginTop: glass.space.sm,
  },
  upiNoticeText: {
    flex: 1,
    fontSize: glass.fontSize.xs,
    color: glass.text,
    lineHeight: 16,
  },
  upiManualNote: {
    fontSize: glass.fontSize.xs,
    color: glass.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
  billBreakdown: {
    padding: glass.space.md,
    gap: glass.space.sm,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  billLabel: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
  },
  billValue: {
    fontSize: glass.fontSize.sm,
    color: glass.text,
    fontWeight: glass.fontWeight.semibold,
  },
  billRowTotal: {
    borderTopWidth: 1,
    borderTopColor: glass.borderSubtle,
    paddingTop: glass.space.md,
    marginTop: glass.space.sm,
  },
  billTotalLabel: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  billTotalValue: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
  },
  checkoutFooter: {
    padding: glass.space.md,
    borderTopWidth: 1,
    borderTopColor: glass.border,
    backgroundColor: glass.bgElevated,
  },
  checkoutBtn: {
    width: '100%',
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: glass.bgModal,
    justifyContent: 'center',
    alignItems: 'center',
    padding: glass.space.md,
  },
  confirmCard: {
    backgroundColor: glass.bgModalCard,
    borderRadius: glass.radius.xxl,
    padding: glass.space.xl,
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: glass.borderStrong,
  },
  upiIconHeader: {
    marginBottom: glass.space.md,
  },
  confirmTitle: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    textAlign: 'center',
  },
  upiAmountText: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.bold,
    color: glass.textSub,
    marginBottom: glass.space.lg,
  },
  upiBankCard: {
    width: '100%',
    marginVertical: glass.space.md,
  },
  upiBankHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: glass.space.sm,
  },
  upiBankName: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  upiBankDetail: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginTop: glass.space.sm,
  },
  upiQrWrapper: {
    alignItems: 'center',
    marginVertical: glass.space.md,
  },
  upiQrFrame: {
    padding: glass.space.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: glass.radius.lg,
    ...glass.cardShadowElevated,
  },
  upiQrImage: {
    width: 150,
    height: 150,
    borderRadius: glass.radius.sm,
  },
  upiQrHint: {
    fontSize: glass.fontSize.xs,
    color: glass.textDim,
    marginTop: glass.space.sm,
    fontWeight: glass.fontWeight.bold,
  },
  upiQuickPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: glass.space.sm,
    backgroundColor: glass.bgElevated,
    borderWidth: 1,
    borderColor: glass.purple,
    paddingVertical: glass.space.sm,
    borderRadius: glass.radius.md,
    marginBottom: glass.space.md,
    width: '100%',
  },
  upiQuickPayText: {
    color: glass.purple,
    fontWeight: glass.fontWeight.extrabold,
    fontSize: glass.fontSize.sm,
  },
  upiRefInputBox: {
    marginBottom: glass.space.md,
  },
  upiRefLabel: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 0.5,
    marginBottom: glass.space.xs,
  },
  upiInput: {
    backgroundColor: glass.bgInput,
    borderRadius: glass.radius.md,
    borderWidth: 1,
    borderColor: glass.border,
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.sm,
    color: glass.text,
    fontSize: glass.fontSize.md,
  },
  upiFeedback: {
    padding: glass.space.md,
    borderRadius: glass.radius.md,
    marginBottom: glass.space.md,
  },
  upiSuccess: {
    backgroundColor: glass.successDim,
    borderWidth: 1,
    borderColor: glass.successBorder,
  },
  upiError: {
    backgroundColor: glass.dangerDim,
    borderWidth: 1,
    borderColor: glass.dangerBorder,
  },
  upiFeedbackText: {
    fontSize: glass.fontSize.sm,
    textAlign: 'center',
  },
  upiSuccessText: {
    color: glass.success,
  },
  upiErrorText: {
    color: glass.danger,
  },
  verifyPayBtn: {
    width: '100%',
    marginTop: glass.space.sm,
  },
  verifyPayBtnText: {
    color: '#FFFFFF',
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
  },
  confirmCheckCircle: {
    width: 60,
    height: 60,
    borderRadius: glass.radius.circle,
    backgroundColor: glass.purpleBright,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: glass.space.md,
  },
  confirmOrderNumber: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.bold,
    color: glass.purple,
    marginTop: glass.space.xs,
    marginBottom: glass.space.md,
  },
  confirmDesc: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    textAlign: 'center',
    lineHeight: glass.lineHeight.relaxed * glass.fontSize.sm,
    marginBottom: glass.space.xl,
  },
  confirmOtpBox: {
    backgroundColor: glass.purpleDim,
    borderRadius: glass.radius.lg,
    paddingVertical: glass.space.md,
    paddingHorizontal: glass.space.xl,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: glass.purple,
    marginBottom: glass.space.md,
    width: '100%',
  },
  confirmOtpLabel: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 1,
    marginBottom: glass.space.xs,
  },
  confirmOtpCode: {
    fontSize: 32,
    fontWeight: glass.fontWeight.black,
    color: glass.text,
    letterSpacing: 4,
  },
  confirmOutletBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
    backgroundColor: glass.purpleDim,
    paddingHorizontal: glass.space.sm,
    paddingVertical: glass.space.xs,
    borderRadius: glass.radius.sm,
    marginBottom: glass.space.md,
  },
  confirmOutletText: {
    fontSize: glass.fontSize.xs,
    color: glass.textMuted,
  },
  confirmPaymentPill: {
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.sm,
    borderRadius: glass.radius.md,
    marginBottom: glass.space.md,
    width: '100%',
    alignItems: 'center',
  },
  confirmPaymentCash: {
    backgroundColor: glass.goldDim,
    borderWidth: 1,
    borderColor: glass.gold,
  },
  confirmPaymentUpi: {
    backgroundColor: glass.tealDim,
    borderWidth: 1,
    borderColor: glass.teal,
  },
  confirmPaymentPillText: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.extrabold,
  },
  confirmPaymentCashText: {
    color: glass.gold,
  },
  confirmPaymentUpiText: {
    color: glass.teal,
  },
  doneBtn: {
    width: '100%',
    marginTop: glass.space.sm,
  },
  // Active Order Live Tracker Banner
  activeOrderBanner: {
    borderRadius: glass.radius.xl,
    borderWidth: 1.5,
    borderColor: glass.purple,
    marginBottom: glass.space.xl,
    overflow: 'hidden',
  },
  activeOrderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.sm,
    backgroundColor: glass.purpleDim,
    borderBottomWidth: 1,
    borderBottomColor: glass.border,
  },
  activeOrderHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.sm,
  },
  activeOrderPulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: glass.purplePink,
    // Animation handled by component
  },
  activeOrderHeading: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 0.5,
  },
  activeOrderBody: {
    padding: glass.space.md,
  },
  activeOrderMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: glass.space.md,
  },
  activeOrderNumber: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.xs,
  },
  activeOrderOwnerText: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginBottom: glass.space.xs,
    lineHeight: glass.lineHeight.normal * glass.fontSize.sm,
  },
  activeOrderItemsSummary: {
    fontSize: glass.fontSize.sm,
    color: glass.textSub,
    fontWeight: glass.fontWeight.medium,
  },
  activeOtpCard: {
    backgroundColor: glass.purpleDim,
    borderRadius: glass.radius.lg,
    paddingHorizontal: glass.space.md,
    paddingVertical: glass.space.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: glass.purple,
    minWidth: 100,
  },
  activeOtpLabel: {
    fontSize: glass.fontSize.xs,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
    letterSpacing: 0.5,
    marginBottom: glass.space.xs,
  },
  activeOtpCode: {
    fontSize: glass.fontSize.xl,
    fontWeight: glass.fontWeight.black,
    color: glass.text,
    letterSpacing: 2,
  },
  activePaymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: glass.space.md,
  },
  activePaymentInfo: {
    flex: 1,
  },
  activePaymentTotal: {
    fontSize: glass.fontSize.lg,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
    marginBottom: glass.space.xs,
  },
  activePaymentMethodText: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
  },
  // History
  historyCard: {
    marginBottom: glass.space.md,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.sm,
  },
  historyOrderNum: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  historyItemsText: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
    marginBottom: glass.space.md,
  },
  historyBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: glass.space.sm,
  },
  historyTotal: {
    fontSize: glass.fontSize.md,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.text,
  },
  historyPayText: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
  },
  historyOtpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: glass.space.xs,
    paddingTop: glass.space.sm,
    borderTopWidth: 1,
    borderTopColor: glass.borderSubtle,
  },
  historyOtpLabel: {
    fontSize: glass.fontSize.sm,
    color: glass.textMuted,
  },
  historyOtpValue: {
    fontSize: glass.fontSize.sm,
    fontWeight: glass.fontWeight.extrabold,
    color: glass.purple,
  },
});