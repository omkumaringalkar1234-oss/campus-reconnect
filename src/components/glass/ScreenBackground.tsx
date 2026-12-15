/**
 * ScreenBackground ― the clean, fast, lightweight base layer every screen sits on.
 *
 * Replaced heavy runtime animations, infinite loops, and particle physics
 * with a high-performance static glass vignette gradient for smooth Android scrolling
 * and zero typing latency.
 */

import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';

import { useAppTheme } from '@/context/theme-context';
import { withAlpha } from '@/theme';

export type ScreenBackgroundProps = {
  children?: React.ReactNode;
  /** `screen` = full page base. `modal` = dimmer, fewer layers. */
  variant?: 'screen' | 'modal' | 'soft';
  /** Maintained for backwards compatibility (static mode). */
  particles?: number;
  /** Maintained for backwards compatibility. */
  animated?: boolean;
  style?: ViewStyle;
  /** Optional extra tint washed over everything. */
  tint?: string;
};

export function ScreenBackground({
  children,
  variant = 'screen',
  style,
  tint,
}: ScreenBackgroundProps) {
  const { isDark, glass } = useAppTheme();

  return (
    <View style={[styles.root, { backgroundColor: glass.bg }, style]}>
      {/* 1 ― Static subtle radiant gradient */}
      <LinearGradient
        colors={
          isDark
            ? ['rgba(124, 77, 255, 0.12)', 'rgba(13, 15, 26, 0.4)', 'transparent']
            : ['rgba(108, 92, 231, 0.08)', 'rgba(240, 242, 248, 0.6)', 'transparent']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.8 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* 2 ― Optional brand tint */}
      {!!tint && (
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(tint, isDark ? 0.06 : 0.03) }]}
          pointerEvents="none"
        />
      )}

      {/* 3 ― Static subtle floor grid */}
      {variant === 'screen' && (
        <View pointerEvents="none" style={styles.gridWrap}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.gridLine,
                {
                  top: `${30 + i * 20}%`,
                  backgroundColor: glass.borderPurple,
                  opacity: isDark ? 0.04 + i * 0.015 : 0.02 + i * 0.01,
                },
              ]}
            />
          ))}
        </View>
      )}

      {/* 4 ― Top & bottom vignettes */}
      <LinearGradient
        colors={
          isDark
            ? ['rgba(10, 12, 20, 0.65)', 'transparent']
            : ['rgba(248, 249, 253, 0.7)', 'transparent']
        }
        style={styles.fadeTop}
        pointerEvents="none"
      />
      <LinearGradient
        colors={
          isDark
            ? ['transparent', 'rgba(10, 12, 20, 0.85)']
            : ['transparent', 'rgba(240, 242, 248, 0.8)']
        }
        style={styles.fadeBottom}
        pointerEvents="none"
      />

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  gridWrap: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
  },
  fadeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
  },
  fadeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
  },
});

export default ScreenBackground;
