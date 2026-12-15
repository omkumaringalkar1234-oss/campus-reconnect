/**
 * Glass UI Components - Reusable Glassmorphism Components
 * Fully theme-aware: reads from AppThemeProvider so both dark AND light mode
 * apply the correct colors everywhere.
 */
import { Glass, GlassTheme, createGlassBadge, createGlassButton, createGlassCard } from '@/constants/glass-theme';
import { useAppTheme } from '@/context/theme-context';
import { Ionicons } from '@expo/vector-icons';
import {
    GlassView as NativeGlassView,
    isGlassEffectAPIAvailable,
    isLiquidGlassAvailable,
} from 'expo-glass-effect';
import React, { forwardRef } from 'react';
import {
    Animated, Platform, Pressable,
    PressableProps, StyleProp, StyleSheet, Text,
    TextInput,
    TextInputProps, View,
    ViewProps,
    ViewStyle
} from 'react-native';

const supportsLiquidGlass =
  Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

const createGradient = (colors: [string, string]) => Platform.select({
  web: { background: `linear-gradient(135deg, ${colors[0]} 0%, ${colors[1]} 100%)` },
  default: { backgroundColor: colors[0] },
});

/** Hook that returns the active GlassTheme. Falls back to dark Glass for components that don't have a provider. */
function useGlass(): GlassTheme {
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { glass } = useAppTheme();
    return glass;
  } catch {
    return Glass;
  }
}

// ==========================================
// GLASS VIEW - Base glass container
// ==========================================
export interface GlassViewProps extends ViewProps {
  variant?: 'default' | 'elevated' | 'subtle' | 'modal';
  blur?: 'light' | 'medium' | 'heavy' | 'intense';
  padding?: number;
  children: React.ReactNode;
}

export const GlassView = forwardRef<View, GlassViewProps>(
  ({ variant = 'default', blur = 'medium', padding, children, style, ...props }, ref) => {
    const g = useGlass();
    const baseStyle = {
      ...createGlassCard(variant === 'elevated', g),
      ...(supportsLiquidGlass && { backgroundColor: 'transparent' }),
    };
    const variantStyles: Record<string, ViewStyle> = {
      default: {},
      elevated: { ...g.cardShadowElevated },
      subtle: { backgroundColor: g.bgLayer, borderColor: g.borderSubtle },
      modal: { backgroundColor: g.bgModalCard, borderColor: g.borderStrong, ...g.cardShadowElevated },
    };

    const blurStyle = Platform.select({
      web: variant === 'modal' ? { backdropFilter: g.blur.light, WebkitBackdropFilter: g.blur.light } : {},
      default: {},
    });

    return (
      <View
        ref={ref}
        style={[
          baseStyle,
          variantStyles[variant],
          blurStyle,
          { padding: padding ?? g.space.md },
          style,
        ] as any}
        {...props}
      >
        {supportsLiquidGlass && (
          <NativeGlassView
            pointerEvents="none"
            glassEffectStyle="regular"
            colorScheme="dark"
            tintColor={variant === 'modal' ? 'rgba(24,30,36,0.48)' : 'rgba(255,255,255,0.07)'}
            style={[StyleSheet.absoluteFill, { borderRadius: g.radius.xl }]}
          />
        )}
        {children}
      </View>
    );
  }
);

GlassView.displayName = 'GlassView';

// ==========================================
// GLASS CARD - Content card with glass effect
// ==========================================
export interface GlassCardProps extends ViewProps {
  variant?: 'default' | 'elevated' | 'interactive' | 'hero' | 'flat' | 'subtle';
  onPress?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const GlassCard = forwardRef<View, GlassCardProps>(
  ({ variant = 'default', onPress, children, style, ...props }, ref) => {
    const g = useGlass();
    const baseStyle = {
      ...createGlassCard(variant === 'elevated' || variant === 'hero', g),
      ...(supportsLiquidGlass && { backgroundColor: 'transparent' }),
    };

    const variantStyles: Record<string, ViewStyle> = {
      default: {},
      subtle: { backgroundColor: g.bgLayer, borderColor: g.borderSubtle },
      flat: { borderWidth: 1, borderColor: g.borderSubtle, backgroundColor: g.bgLayer },
      elevated: { ...g.cardShadowElevated },
      interactive: { ...g.cardShadow },
      hero: { ...g.cardShadowElevated, borderColor: g.borderPurple, backgroundColor: g.purpleDim },
    };

    const blurStyle = {};

    const Component = onPress ? Pressable : View;
    const pressStyles = onPress
      ? ({ pressed }: { pressed: boolean }) => [
          style,
          pressed && { opacity: 0.9, transform: [{ scale: 0.98 }], backgroundColor: g.bgCardPressed },
        ]
      : style;

    return (
      <Component
        ref={ref}
        style={[baseStyle, variantStyles[variant], blurStyle, pressStyles] as any}
        onPress={onPress}
        {...props}
      >
        {supportsLiquidGlass && (
          <NativeGlassView
            pointerEvents="none"
            glassEffectStyle="regular"
            colorScheme="dark"
            tintColor={variant === 'hero' ? 'rgba(155,92,255,0.16)' : 'rgba(255,255,255,0.07)'}
            style={[StyleSheet.absoluteFill, { borderRadius: g.radius.xl }]}
          />
        )}
        {children}
      </Component>
    );
  }
);

GlassCard.displayName = 'GlassCard';

// ==========================================
// GLASS INPUT - Text input with glass styling
// ==========================================
export interface GlassInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  icon?: React.ReactNode;
  error?: string;
  iconColor?: string;
  leftElement?: React.ReactNode;
  rightElement?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const GlassInput = forwardRef<TextInput, GlassInputProps>(
  ({ label, icon, error, iconColor, leftElement, rightElement, style, ...props }, ref) => {
    const g = useGlass();
    const [focused, setFocused] = React.useState(false);

    const borderColor = error ? (focused ? g.danger : g.dangerBorder) : (focused ? g.borderFocus : g.border);
    const bgColor = focused ? g.purpleDim : g.bgInput;
    const labelColor = focused ? g.purple : g.textMuted;

    return (
      <View style={{ gap: g.space.xs, width: '100%' }}>
        {label && (
          <Text style={{ fontSize: g.fontSize.xs, fontWeight: g.fontWeight.semibold as any, letterSpacing: 0.5, textTransform: 'uppercase', color: labelColor }}>
            {label}
          </Text>
        )}
        <View style={[{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: g.radius.md, paddingHorizontal: g.space.md, minHeight: 52, gap: g.space.sm }, { borderColor, backgroundColor: bgColor }, style]}>
          {(leftElement || icon) && <View style={{ paddingHorizontal: g.space.xs }}>{leftElement || icon}</View>}
          <TextInput
            ref={ref}
            style={[{ flex: 1, fontSize: g.fontSize.md, fontWeight: g.fontWeight.medium as any }, { color: g.text }]}
            placeholderTextColor={g.textDim}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            selectionColor={g.purple}
            {...props}
          />
          {rightElement && <View style={{ paddingHorizontal: g.space.xs }}>{rightElement}</View>}
        </View>
        {error && <Text style={{ fontSize: g.fontSize.xs, color: g.danger, marginLeft: g.space.xs }}>{error}</Text>}
      </View>
    );
  }
);

GlassInput.displayName = 'GlassInput';

// ==========================================
// GLASS BUTTON - Primary, secondary, ghost variants
// ==========================================
export interface GlassButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gradient';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fullWidth?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const GlassButton = forwardRef<View, GlassButtonProps>(
  ({
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    loading = false,
    leftIcon,
    rightIcon,
    children,
    style,
    disabled,
    onPress,
    ...props
  }, ref) => {
    const g = useGlass();
    const isDisabled = disabled || loading;

    const sizeStyles: Record<string, ViewStyle> = {
      sm: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: g.radius.sm, gap: 6 },
      md: { paddingVertical: 12, paddingHorizontal: 20, borderRadius: g.radius.md, gap: 8 },
      lg: { paddingVertical: 16, paddingHorizontal: 24, borderRadius: g.radius.lg, gap: 10 },
      xl: { paddingVertical: 20, paddingHorizontal: 32, borderRadius: g.radius.xl, gap: 12 },
    };

    const variantStyles = createGlassButton(variant, g);
    const textColor = variant === 'primary' || variant === 'danger' || variant === 'gradient'
      ? '#FFFFFF'
      : variant === 'secondary'
      ? g.purple
      : g.textSub;

    return (
      <Pressable
        ref={ref}
        style={({ pressed }) => [
          { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
          sizeStyles[size],
          variantStyles,
          variant === 'gradient' ? createGradient(g.purpleGrad) : {},
          fullWidth && { width: '100%' },
          { opacity: isDisabled ? 0.5 : pressed ? 0.9 : 1, transform: pressed && !isDisabled ? [{ scale: 0.97 }] : [] },
          style,
        ]}
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        {...props}
      >
        {loading ? (
          <View style={{ width: 20, height: 20 }} />
        ) : (
          <>
            {leftIcon && <View>{leftIcon}</View>}
            <Text style={{ fontWeight: g.fontWeight.extrabold as any, letterSpacing: 0.3, color: textColor, fontSize: size === 'sm' ? g.fontSize.sm : size === 'lg' ? g.fontSize.lg : size === 'xl' ? g.fontSize.xl : g.fontSize.md }}>
              {children}
            </Text>
            {rightIcon && <View>{rightIcon}</View>}
          </>
        )}
      </Pressable>
    );
  }
);

GlassButton.displayName = 'GlassButton';

// ==========================================
// GLASS BADGE - Status/badge component
// ==========================================
export interface GlassBadgeProps {
  variant?: 'purple' | 'teal' | 'gold' | 'danger' | 'info';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  dot?: boolean;
}

export const GlassBadge = ({ variant = 'purple', size = 'md', children, style, dot }: GlassBadgeProps) => {
  const g = useGlass();
  const sizeStyles: Record<string, ViewStyle> = {
    xs: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: g.radius.pill, gap: 3 },
    sm: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: g.radius.pill, gap: 4 },
    md: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: g.radius.pill, gap: 5 },
    lg: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: g.radius.pill, gap: 6 },
  };

  const badgeStyle = createGlassBadge(variant, g);
  const dotColors: Record<string, string> = {
    purple: g.purple, teal: g.teal, gold: g.gold, danger: g.danger, info: g.info,
  };
  const textColor = variant === 'purple' ? g.purple : variant === 'teal' ? g.teal : variant === 'gold' ? g.gold : variant === 'danger' ? g.danger : g.info;

  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', borderWidth: 1 }, badgeStyle, sizeStyles[size], style]}>
      {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dotColors[variant] }} />}
      <Text style={{ fontSize: g.fontSize.xs, fontWeight: g.fontWeight.extrabold as any, letterSpacing: 0.3, color: textColor }}>
        {children}
      </Text>
    </View>
  );
};

// ==========================================
// GLASS PILL - Filter/tab pill
// ==========================================
export interface GlassPillProps extends PressableProps {
  selected?: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'default' | 'purple' | 'teal';
}

export const GlassPill = forwardRef<View, GlassPillProps>(
  ({ selected = false, children, variant = 'default', style, ...props }, ref) => {
    const g = useGlass();
    const baseStyle = {
      paddingHorizontal: g.space.md,
      paddingVertical: g.space.xs,
      borderRadius: g.radius.pill,
      borderWidth: 1,
    };
    const variantStyles = selected
      ? variant === 'teal'
        ? { backgroundColor: g.teal, borderColor: g.teal }
        : { backgroundColor: g.purpleBright, borderColor: g.purpleBright }
      : { backgroundColor: g.bgCard, borderColor: g.border };
    const textColor = selected ? '#FFFFFF' : g.textSub;

    return (
      <Pressable
        ref={ref}
        style={({ pressed }) => [baseStyle, variantStyles, style as ViewStyle, pressed && { opacity: 0.8 }]}
        {...props}
      >
        <Text style={{ fontSize: g.fontSize.sm, fontWeight: g.fontWeight.bold as any, color: textColor }}>{children}</Text>
      </Pressable>
    );
  }
);

GlassPill.displayName = 'GlassPill';

// ==========================================
// GLASS AVATAR - User avatar with glass ring
// ==========================================
export interface GlassAvatarProps {
  source?: { uri: string } | number;
  initials?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  ringColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const GlassAvatar = ({
  source,
  initials,
  size = 'md',
  ring = true,
  ringColor,
  style,
}: GlassAvatarProps) => {
  const g = useGlass();
  const resolvedRingColor = ringColor ?? g.purple;
  const sizeMap: Record<string, number> = { xs: 28, sm: 36, md: 44, lg: 56, xl: 72 };
  const diameter = sizeMap[size];
  const fontSize = diameter * 0.35;

  return (
    <View style={[{ width: diameter, height: diameter }, style]}>
      {ring && (
        <View style={[{ position: 'absolute', borderRadius: g.radius.circle, borderWidth: 2, opacity: 0.5, width: diameter, height: diameter }, { borderColor: resolvedRingColor }]} />
      )}
      <View style={{ width: '100%', height: '100%', borderRadius: g.radius.circle, backgroundColor: g.bgCard, borderWidth: 1, borderColor: g.border, alignItems: 'center', justifyContent: 'center' }}>
        {source ? (
          <View style={{ width: diameter, height: diameter, borderRadius: g.radius.circle, overflow: 'hidden' }}>
            <View style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize, fontWeight: '700', color: resolvedRingColor }}>{initials || '?'}</Text>
            </View>
          </View>
        ) : (
          <View style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize, fontWeight: '700', color: resolvedRingColor }}>{initials || '?'}</Text>
          </View>
        )}
      </View>
    </View>
  );
};

// ==========================================
// GLASS MODAL - Modal with glass backdrop
// ==========================================
export interface GlassModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'full';
  backdropOpacity?: number;
}

export const GlassModal = ({ visible, onClose, children, size = 'md', backdropOpacity = 0.75 }: GlassModalProps) => {
  const g = useGlass();
  if (!visible) return null;

  const sizeStyles: Record<string, ViewStyle> = {
    sm: { maxWidth: 320, width: '90%' },
    md: { maxWidth: 440, width: '90%' },
    lg: { maxWidth: 560, width: '95%' },
    full: { maxWidth: '100%', width: '100%', height: '100%', borderRadius: 0 },
  };

  return (
    <View style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', padding: g.space.md }]}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${backdropOpacity})` }]} onPress={onClose} />
      <View style={[{ borderRadius: g.radius.xxl, padding: g.space.lg, maxHeight: '90%' }, createGlassCard(true, g), { borderColor: g.borderStrong }, sizeStyles[size]]}>
        {children}
      </View>
    </View>
  );
};

// ==========================================
// GLASS DIVIDER
// ==========================================
export interface GlassDividerProps {
  style?: StyleProp<ViewStyle>;
  label?: string;
}

export const GlassDivider = ({ style, label }: GlassDividerProps) => {
  const g = useGlass();
  if (label) {
    return (
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: g.space.md, marginVertical: g.space.md }, style]}>
        <View style={{ flex: 1, height: 1, backgroundColor: g.border }} />
        <Text style={{ fontSize: g.fontSize.xs, color: g.textDim, fontWeight: g.fontWeight.semibold as any, letterSpacing: 0.5 }}>{label}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: g.border }} />
      </View>
    );
  }
  return <View style={[{ flex: 1, height: 1, backgroundColor: g.border }, style]} />;
};

// ==========================================
// GLASS SECTION HEADER
// ==========================================
export interface GlassSectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const GlassSectionHeader = ({ title, subtitle, action, style }: GlassSectionHeaderProps) => {
  const g = useGlass();
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: g.space.md }, style]}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: g.fontSize.xxl, fontWeight: g.fontWeight.extrabold as any, color: g.text }}>{title}</Text>
        {subtitle && <Text style={{ fontSize: g.fontSize.sm, color: g.textMuted, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {action && <View>{action}</View>}
    </View>
  );
};

// ==========================================
// GLASS LIST ITEM - Standardized list row
// ==========================================
export interface GlassListItemProps extends PressableProps {
  left?: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  badge?: string;
  badgeVariant?: 'purple' | 'teal' | 'gold' | 'danger';
  style?: StyleProp<ViewStyle>;
}

export const GlassListItem = forwardRef<View, GlassListItemProps>(
  ({ left, title, subtitle, right, badge, badgeVariant = 'purple', style, ...props }, ref) => {
    const g = useGlass();
    return (
      <Pressable
        ref={ref}
        style={({ pressed }) => [
          { flexDirection: 'row', alignItems: 'center', paddingVertical: g.space.md, paddingHorizontal: g.space.md, borderRadius: g.radius.md, gap: g.space.md },
          { backgroundColor: pressed ? g.bgCardHover : g.bgCard },
          style,
        ]}
        {...props}
      >
        {left && <View style={{ width: 44, height: 44, borderRadius: g.radius.sm, backgroundColor: g.purpleDim, alignItems: 'center', justifyContent: 'center' }}>{left}</View>}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: g.fontSize.md, fontWeight: g.fontWeight.bold as any, color: g.text }}>{title}</Text>
          {subtitle && <Text style={{ fontSize: g.fontSize.sm, color: g.textMuted, marginTop: 1 }}>{subtitle}</Text>}
        </View>
        {badge && <GlassBadge variant={badgeVariant} size="sm">{badge}</GlassBadge>}
        {right && <View style={{ alignItems: 'flex-end' }}>{right}</View>}
      </Pressable>
    );
  }
);

GlassListItem.displayName = 'GlassListItem';

// ==========================================
// GLASS PROGRESS STEPPER - Order tracking
// ==========================================
export interface GlassStepperProps {
  steps: { label: string; icon?: React.ReactNode }[];
  activeIndex: number;
  completedColor?: string;
  inactiveColor?: string;
  lineColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const GlassStepper = ({
  steps,
  activeIndex,
  completedColor,
  inactiveColor,
  lineColor,
  style,
}: GlassStepperProps) => {
  const g = useGlass();
  const resolvedCompleted = completedColor ?? g.purple;
  const resolvedInactive = inactiveColor ?? g.textDim;
  const resolvedLine = lineColor ?? g.border;

  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: g.space.xs }, style]}>
      {steps.map((step, index) => (
        <View key={index} style={{ alignItems: 'center', flex: 1 }}>
          <View style={{ marginBottom: g.space.xs }}>
            <View style={[
              { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
              index < activeIndex
                ? { backgroundColor: resolvedCompleted, borderColor: resolvedCompleted }
                : index === activeIndex
                ? { backgroundColor: 'transparent', borderColor: resolvedCompleted, borderWidth: 2 }
                : { backgroundColor: g.bgCard, borderColor: resolvedInactive },
            ]}>
              {index < activeIndex && <Ionicons name="checkmark" size={12} color={g.bg} />}
              {index === activeIndex && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: resolvedCompleted }} />}
              {index > activeIndex && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: resolvedInactive }} />}
            </View>
          </View>
          <Text style={{ fontSize: g.fontSize.xs, textAlign: 'center', fontWeight: g.fontWeight.semibold as any, color: index <= activeIndex ? g.text : resolvedInactive }}>
            {step.label}
          </Text>
          {index < steps.length - 1 && (
            <View style={[{ flex: 1, height: 2, marginHorizontal: g.space.xs, marginBottom: 18 }, { backgroundColor: index < activeIndex ? resolvedCompleted : resolvedLine }]} />
          )}
        </View>
      ))}
    </View>
  );
};

// ==========================================
// GLASS SEARCH BAR
// ==========================================
export interface GlassSearchBarProps extends Omit<TextInputProps, 'style'> {
  placeholder?: string;
  onClear?: () => void;
  onFilter?: () => void;
  showFilter?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const GlassSearchBar = ({
  placeholder = 'Search...',
  onClear,
  onFilter,
  showFilter = false,
  style,
  value,
  onChangeText,
  ...props
}: GlassSearchBarProps) => {
  const g = useGlass();
  const [focused, setFocused] = React.useState(false);
  const [text, setText] = React.useState(value || '');

  React.useEffect(() => { setText(value || ''); }, [value]);

  const handleChange = (newText: string) => {
    setText(newText);
    onChangeText?.(newText);
  };

  return (
    <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: g.radius.lg, paddingHorizontal: g.space.md, height: 54, backgroundColor: g.bgInput, gap: g.space.sm }, { borderColor: focused ? g.borderFocus : g.border }, style]}>
      <Ionicons name="search" size={20} color={focused ? g.purple : g.textMuted} style={{ marginRight: g.space.xs }} />
      <TextInput
        style={{ flex: 1, fontSize: g.fontSize.md, color: g.text }}
        placeholder={placeholder}
        placeholderTextColor={g.textDim}
        value={text}
        onChangeText={handleChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
      />
      {text && onClear ? (
        <Pressable onPress={onClear} style={{ padding: g.space.xs }}>
          <Ionicons name="close-circle" size={18} color={g.textMuted} />
        </Pressable>
      ) : showFilter && onFilter ? (
        <Pressable onPress={onFilter} style={{ padding: g.space.xs }}>
          <Ionicons name="options-outline" size={18} color={g.purple} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
};

// ==========================================
// GLASS FLOATING ACTION BUTTON
// ==========================================
export interface GlassFABProps extends PressableProps {
  icon: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'primary' | 'teal' | 'pink';
  style?: StyleProp<ViewStyle>;
}

export const GlassFAB = ({ icon, size = 'md', variant = 'primary', style, ...props }: GlassFABProps) => {
  const g = useGlass();
  const sizeMap: Record<string, { size: number; iconSize: number }> = {
    sm: { size: 44, iconSize: 18 },
    md: { size: 56, iconSize: 24 },
    lg: { size: 68, iconSize: 28 },
  };
  const { size: fabSize } = sizeMap[size];
  const variantColors: Record<string, string> = { primary: g.purpleBright, teal: g.teal, pink: g.purplePink };
  const bgColor = variantColors[variant];

  return (
    <Pressable
      style={({ pressed }) => [
        { borderRadius: g.radius.circle, alignItems: 'center', justifyContent: 'center', ...g.btnShadow },
        { width: fabSize, height: fabSize, backgroundColor: bgColor },
        pressed && { transform: [{ scale: 0.92 }] },
        style,
      ]}
      {...props}
    >
      {icon}
    </Pressable>
  );
};

// ==========================================
// GLASS ALERT / TOAST
// ==========================================
export interface GlassAlertProps {
  variant: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const GlassAlert = ({ variant, title, message, action, onDismiss, style }: GlassAlertProps) => {
  const g = useGlass();
  const variantStyles: Record<string, { bg: string; border: string; iconColor: string }> = {
    info: { bg: g.infoDim, border: g.infoBorder, iconColor: g.info },
    success: { bg: g.successDim, border: g.successBorder, iconColor: g.success },
    warning: { bg: g.goldDim, border: g.warningBorder, iconColor: g.gold },
    danger: { bg: g.dangerDim, border: g.dangerBorder, iconColor: g.danger },
  };
  const v = variantStyles[variant];
  const icons: Record<string, string> = { info: 'information-circle', success: 'checkmark-circle', warning: 'alert-circle', danger: 'close-circle' };

  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start', borderRadius: g.radius.md, padding: g.space.md, borderWidth: 1, gap: g.space.md }, { backgroundColor: v.bg, borderColor: v.border }, style]}>
      <View style={{ flex: 1, flexDirection: 'row', gap: g.space.md }}>
        <Ionicons name={icons[variant] as any} size={20} color={v.iconColor} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: g.fontSize.md, fontWeight: g.fontWeight.bold as any, color: g.text }}>{title}</Text>
          {message && <Text style={{ fontSize: g.fontSize.sm, marginTop: 2, lineHeight: 18, color: g.text }}>{message}</Text>}
        </View>
      </View>
      {action && (
        <Pressable style={{ paddingHorizontal: g.space.md, paddingVertical: g.space.xs, borderRadius: g.radius.sm, backgroundColor: g.bgCard, borderWidth: 1, borderColor: g.border }} onPress={action.onPress}>
          <Text style={{ fontSize: g.fontSize.sm, fontWeight: g.fontWeight.bold as any, color: g.purple }}>{action.label}</Text>
        </Pressable>
      )}
      {onDismiss && (
        <Pressable onPress={onDismiss} style={{ padding: g.space.xs }}>
          <Ionicons name="close" size={18} color={g.textMuted} />
        </Pressable>
      )}
    </View>
  );
};

// ==========================================
// GLASS TAB BAR ITEM
// ==========================================
export interface GlassTabItemProps {
  focused: boolean;
  icon: React.ReactNode;
  label: string;
  badge?: string | number;
  onPress: () => void;
}

export const GlassTabItem = ({ focused, icon, label, badge, onPress }: GlassTabItemProps) => {
  const g = useGlass();
  return (
    <Pressable style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: g.space.xs }} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }}>
      <View style={[{ width: 40, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, focused && { backgroundColor: g.purpleDim }]}>
        {icon}
      </View>
      <Text style={[{ fontSize: 10, fontWeight: '700' }, focused ? { color: g.purple } : { color: g.textMuted }]}>{label}</Text>
      {badge && (
        <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: g.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
          <Text style={{ fontSize: 9, fontWeight: '800', color: '#FFFFFF' }}>{badge}</Text>
        </View>
      )}
    </Pressable>
  );
};

// ==========================================
// GLASS HEADER - Screen header with glass effect
// ==========================================
export interface GlassHeaderProps {
  title: string;
  subtitle?: string;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const GlassHeader = ({ title, subtitle, leftAction, rightAction, style }: GlassHeaderProps) => {
  const g = useGlass();
  return (
    <View style={[{ paddingHorizontal: g.space.md, paddingVertical: g.space.md }, createGlassCard(false, g), { borderBottomWidth: 1, borderBottomColor: g.border }, style]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        {leftAction && <View style={{ width: 44 }}>{leftAction}</View>}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontSize: g.fontSize.lg, fontWeight: g.fontWeight.extrabold as any, color: g.text }}>{title}</Text>
          {subtitle && <Text style={{ fontSize: g.fontSize.xs, color: g.textMuted, marginTop: 1 }}>{subtitle}</Text>}
        </View>
        {rightAction && <View style={{ width: 44, alignItems: 'flex-end' }}>{rightAction}</View>}
      </View>
    </View>
  );
};

// Keep the styles object minimal — most dynamic colors are now inlined above
const styles = StyleSheet.create({
  avatarRing: { position: 'absolute', borderRadius: 9999, borderWidth: 2, opacity: 0.5 },
});
