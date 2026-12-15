/**
 * Glass + Purple UI Design Tokens
 * Shared across Login and all inner screens.
 * Complete Glassmorphism Design System for Campus Connect
 */
import { Platform } from 'react-native';

export const GlassDark = {
  // ==========================================
  // BACKGROUNDS - Deep Dark with Subtle Glass Layers
  // ==========================================
  bg: '#0A0010',                    // Deep void background
  bgElevated: '#0F0318',            // Slightly elevated surface
  bgLayer: 'rgba(255,255,255,0.08)', // Base glass layer
  bgCard: 'rgba(24, 14, 42, 0.90)',  // Crisp fast card (no heavy blur required)
  bgCardHover: 'rgba(34, 20, 58, 0.94)',
  bgCardPressed: 'rgba(42, 24, 72, 0.96)',
  bgInput: 'rgba(255,255,255,0.07)',
  bgModal: 'rgba(10,0,16,0.94)',     // Modal backdrop
  bgModalCard: 'rgba(20,10,40,0.98)', // Modal card

  // ==========================================
  // BORDERS - Subtle Glass Edges
  // ==========================================
  border: 'rgba(255,255,255,0.10)',
  borderSubtle: 'rgba(255,255,255,0.06)',
  borderStrong: 'rgba(255,255,255,0.18)',
  borderFocus: 'rgba(196,170,255,0.75)',
  borderActive: 'rgba(196,170,255,0.45)',
  borderPurple: 'rgba(196,170,255,0.3)',

  // ==========================================
  // PURPLES & ACCENTS - The Brand Gradient
  // ==========================================
  purple: '#C4AAFF',                // Primary purple
  purpleDim: 'rgba(196,170,255,0.15)',
  purpleLight: 'rgba(196,170,255,0.25)',
  purpleMed: 'rgba(196,170,255,0.4)',
  purpleBright: '#9B5CFF',          // Bright electric purple
  purplePink: '#FF4BA6',            // Pink accent
  purpleGrad: ['#9B5CFF', '#FF4BA6'] as [string, string],
  purpleGradSoft: ['rgba(155,92,255,0.8)', 'rgba(255,75,166,0.8)'] as [string, string],

  // Teal accent for success/active states
  teal: '#64DCC8',
  tealDim: 'rgba(100,220,200,0.15)',
  tealBright: '#4BE8C0',

  // Gold accent for warnings
  gold: '#FFB84B',
  goldDim: 'rgba(255,184,75,0.12)',

  // ==========================================
  // TEXT HIERARCHY
  // ==========================================
  text: '#FFFFFF',                  // Primary white
  textStrong: '#FFFFFF',            // High emphasis
  textSub: 'rgba(255,255,255,0.65)', // Secondary
  textMuted: 'rgba(255,255,255,0.4)', // Muted
  textDim: 'rgba(255,255,255,0.25)',  // Disabled/placeholder
  textPurple: '#C4AAFF',            // Purple accent text
  textPurpleDim: 'rgba(196,170,255,0.7)',
  textTeal: '#64DCC8',              // Teal accent text
  textGold: '#FFB84B',              // Gold accent text
  textDanger: '#FF6B6B',            // Danger text

  // ==========================================
  // STATUS COLORS with Glass Variants
  // ==========================================
  success: '#4BFF8E',
  successDim: 'rgba(75,255,142,0.12)',
  successBorder: 'rgba(75,255,142,0.3)',
  warning: '#FFB84B',
  warningDim: 'rgba(255,184,75,0.12)',
  warningBorder: 'rgba(255,184,75,0.3)',
  danger: '#FF6B6B',
  dangerDim: 'rgba(255,107,107,0.12)',
  dangerBorder: 'rgba(255,107,107,0.3)',
  info: '#4BB8FF',
  infoDim: 'rgba(75,184,255,0.12)',
  infoBorder: 'rgba(75,184,255,0.3)',

  // ==========================================
  // SHADOWS & GLOWS - Layered Depth
  // ==========================================
  // Card shadows - lightweight single-pass depth for 60fps mobile scroll
  cardShadow: Platform.select({
    web: {
      boxShadow: '0 2px 10px rgba(0,0,0,0.28)'
    },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.28,
      shadowRadius: 8,
      elevation: 4,
    },
  }),

  // Elevated card shadow
  cardShadowElevated: Platform.select({
    web: {
      boxShadow: '0 6px 20px rgba(0,0,0,0.38)'
    },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.35,
      shadowRadius: 14,
      elevation: 8,
    },
  }),

  // Purple glow for primary actions
  glowShadow: Platform.select({
    web: { boxShadow: '0 0 18px rgba(196,170,255,0.28)' },
    default: {
      shadowColor: '#C4AAFF',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.35,
      shadowRadius: 14,
    },
  }),

  // Button shadow with purple glow
  btnShadow: Platform.select({
    web: {
      boxShadow: '0 4px 14px rgba(155,92,255,0.38)'
    },
    default: {
      shadowColor: '#9B5CFF',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 10,
      elevation: 6,
    },
  }),

  // Subtle inner glow for focused inputs
  innerGlow: Platform.select({
    web: { boxShadow: 'inset 0 0 0 1px rgba(196,170,255,0.5)' },
    default: {},
  }),

  // ==========================================
  // BLUR / BACKDROP FILTER VALUES (Mobile-safe)
  // ==========================================
  blur: {
    light: Platform.select({ web: 'blur(4px)', default: null }),
    medium: Platform.select({ web: 'blur(8px)', default: null }),
    heavy: Platform.select({ web: 'blur(10px)', default: null }),
    intense: Platform.select({ web: 'blur(14px)', default: null }),
  },

  // ==========================================
  // SPACING SCALE
  // ==========================================
  space: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },

  // ==========================================
  // BORDER RADIUS
  // ==========================================
  radius: {
    xs: 8,
    sm: 12,
    md: 16,
    lg: 20,
    xl: 24,
    xxl: 28,
    pill: 9999,
    circle: 9999,
  },

  // ==========================================
  // TYPOGRAPHY SCALE
  // ==========================================
  fontSize: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 24,
    xxxl: 32,
    display: 40,
  },

  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
    black: '900' as const,
  },

  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.7,
  },

  // ==========================================
  // ANIMATION TIMING
  // ==========================================
  animation: {
    fast: 150,
    normal: 250,
    slow: 350,
    spring: { tension: 65, friction: 9 },
    springGentle: { tension: 50, friction: 10 },
  },

  // ==========================================
  // Z-INDEX LAYERS
  // ==========================================
  zIndex: {
    base: 0,
    card: 10,
    floating: 100,
    sticky: 200,
    modal: 1000,
    toast: 2000,
    overlay: 500,
  },

  // ==========================================
  // LAYOUT CONSTRAINTS
  // ==========================================
  maxContentWidth: 600,
  screenPadding: 20,
  cardPadding: 20,
};

export const GlassLight = {
  // ==========================================
  // BACKGROUNDS - Clean Crisp Light Theme
  // ==========================================
  bg: '#F4F6FB',                    // Clean modern light canvas
  bgElevated: '#FFFFFF',            // Crisp elevated surface
  bgLayer: 'rgba(15,23,42,0.04)',
  bgCard: '#FFFFFF',
  bgCardHover: '#F8FAFC',
  bgCardPressed: '#EEF2FF',
  bgInput: '#F1F5F9',
  bgModal: 'rgba(15,23,42,0.55)',
  bgModalCard: '#FFFFFF',

  // ==========================================
  // BORDERS - Soft Architectural Borders
  // ==========================================
  border: 'rgba(15,23,42,0.09)',
  borderSubtle: 'rgba(15,23,42,0.05)',
  borderStrong: 'rgba(15,23,42,0.16)',
  borderFocus: '#7C3AED',
  borderActive: 'rgba(124,58,237,0.5)',
  borderPurple: 'rgba(124,58,237,0.22)',

  // ==========================================
  // PURPLES & ACCENTS - High Contrast Brand
  // ==========================================
  purple: '#6D28D9',
  purpleDim: 'rgba(109,40,217,0.09)',
  purpleLight: 'rgba(109,40,217,0.16)',
  purpleMed: 'rgba(109,40,217,0.26)',
  purpleBright: '#7C3AED',
  purplePink: '#C026D3',
  purpleGrad: ['#7C3AED', '#C026D3'] as [string, string],
  purpleGradSoft: ['rgba(124,58,237,0.85)', 'rgba(192,38,211,0.85)'] as [string, string],

  teal: '#0D9488',
  tealDim: 'rgba(13,148,136,0.10)',
  tealBright: '#0F766E',

  gold: '#D97706',
  goldDim: 'rgba(217,119,6,0.10)',

  // ==========================================
  // TEXT HIERARCHY - Sharp, Highly Readable
  // ==========================================
  text: '#0F172A',                  // Deep Slate 900
  textStrong: '#020617',            // Pitch Slate
  textSub: '#334155',               // Slate 700
  textMuted: '#475569',             // Slate 600
  textDim: '#64748B',               // Slate 500 (readable on white)
  textPurple: '#6D28D9',
  textPurpleDim: 'rgba(109,40,217,0.7)',
  textTeal: '#0D9488',
  textGold: '#D97706',
  textDanger: '#DC2626',

  // ==========================================
  // STATUS COLORS
  // ==========================================
  success: '#16A34A',
  successDim: 'rgba(22,163,74,0.10)',
  successBorder: 'rgba(22,163,74,0.25)',
  warning: '#D97706',
  warningDim: 'rgba(217,119,6,0.10)',
  warningBorder: 'rgba(217,119,6,0.25)',
  danger: '#DC2626',
  dangerDim: 'rgba(220,38,38,0.10)',
  dangerBorder: 'rgba(220,38,38,0.25)',
  info: '#0284C7',
  infoDim: 'rgba(2,132,199,0.10)',
  infoBorder: 'rgba(2,132,199,0.25)',

  // ==========================================
  // SHADOWS & GLOWS - Crisp Light Elevation
  // ==========================================
  cardShadow: Platform.select({
    web: {
      boxShadow: '0 2px 8px rgba(15,23,42,0.06)'
    },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 6,
      elevation: 2,
    },
  }),

  cardShadowElevated: Platform.select({
    web: {
      boxShadow: '0 6px 18px rgba(15,23,42,0.09)'
    },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 12,
      elevation: 6,
    },
  }),

  glowShadow: Platform.select({
    web: { boxShadow: '0 0 14px rgba(124,58,237,0.20)' },
    default: {
      shadowColor: '#7C3AED',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.25,
      shadowRadius: 12,
      elevation: 0,
    },
  }),

  btnShadow: Platform.select({
    web: {
      boxShadow: '0 3px 10px rgba(124,58,237,0.28)'
    },
    default: {
      shadowColor: '#7C3AED',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 5,
    },
  }),

  innerGlow: Platform.select({
    web: { boxShadow: 'inset 0 0 0 1.5px #7C3AED' },
    default: {},
  }),

  blur: {
    light: Platform.select({ web: 'blur(4px)', default: null }),
    medium: Platform.select({ web: 'blur(8px)', default: null }),
    heavy: Platform.select({ web: 'blur(10px)', default: null }),
    intense: Platform.select({ web: 'blur(14px)', default: null }),
  },

  space: GlassDark.space,
  radius: GlassDark.radius,
  fontSize: GlassDark.fontSize,
  fontWeight: GlassDark.fontWeight,
  lineHeight: GlassDark.lineHeight,
  animation: GlassDark.animation,
  zIndex: GlassDark.zIndex,
  maxContentWidth: 600,
  screenPadding: 20,
  cardPadding: 20,
};

export const Glass = GlassDark;
export type GlassTheme = typeof GlassDark;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

/**
 * Create a glass card style object
 */
export const createGlassCard = (elevated = false, theme: GlassTheme = GlassDark) => ({
  backgroundColor: theme.bgCard,
  borderRadius: theme.radius.xl,
  borderWidth: 1,
  borderColor: theme.border,
  padding: theme.space.md,
  ...(elevated ? theme.cardShadowElevated : theme.cardShadow),
});

/**
 * Create a glass input style object
 */
export const createGlassInput = (focused = false, theme: GlassTheme = GlassDark) => ({
  backgroundColor: focused ? theme.purpleDim : theme.bgInput,
  borderRadius: theme.radius.md,
  borderWidth: focused ? 1.5 : 1,
  borderColor: focused ? theme.borderFocus : theme.border,
  paddingHorizontal: theme.space.md,
  paddingVertical: theme.space.sm,
  minHeight: 52,
  color: theme.text,
  ...(focused ? theme.innerGlow : {}),
});

/**
 * Create a glass button style object
 */
export const createGlassButton = (
  variant: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gradient' = 'primary',
  theme: GlassTheme = GlassDark
) => {
  const base = {
    borderRadius: theme.radius.md,
    paddingVertical: theme.space.sm,
    paddingHorizontal: theme.space.lg,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.space.sm,
  };

  switch (variant) {
    case 'gradient':
    case 'primary':
      return {
        ...base,
        backgroundColor: theme.purpleBright,
        ...theme.btnShadow,
      };
    case 'secondary':
      return {
        ...base,
        backgroundColor: theme.bgCard,
        borderWidth: 1,
        borderColor: theme.borderPurple,
      };
    case 'ghost':
      return {
        ...base,
        backgroundColor: 'transparent',
      };
    case 'danger':
      return {
        ...base,
        backgroundColor: theme.danger,
        ...Platform.select({
          web: { boxShadow: '0 6px 24px rgba(255,107,107,0.4)' },
          default: {
            shadowColor: theme.danger,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.4,
            shadowRadius: 18,
            elevation: 10,
          },
        }),
      };
  }
};

/**
 * Create gradient background styles for web
 */
export const createGradient = (colors: [string, string], angle = 135) =>
  Platform.select({
    web: {
      background: `linear-gradient(${angle}deg, ${colors[0]} 0%, ${colors[1]} 100%)`,
    },
    default: {
      backgroundColor: colors[0],
    },
  });

/**
 * Glass badge style
 */
export const createGlassBadge = (
  variant: 'purple' | 'teal' | 'gold' | 'danger' | 'info' = 'purple',
  theme: GlassTheme = GlassDark
) => {
  const base = {
    paddingHorizontal: theme.space.sm,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
  };

  const variants = {
    purple: { backgroundColor: theme.purpleDim, borderColor: theme.borderPurple },
    teal: { backgroundColor: theme.tealDim, borderColor: theme.successBorder },
    gold: { backgroundColor: theme.goldDim, borderColor: theme.warningBorder },
    danger: { backgroundColor: theme.dangerDim, borderColor: theme.dangerBorder },
    info: { backgroundColor: theme.infoDim, borderColor: theme.infoBorder },
  };

  return { ...base, ...variants[variant] };
};