import type { ShoeUsage } from '@go/shared';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

// Status steps from the shared dataviz palette; always paired with an icon and a word.
const STATUS = {
  fresh: { color: '#0aac23', icon: '●', label: 'Good' },
  worn: { color: '#fbb315', icon: '▲', label: 'Getting worn' },
  retire: { color: '#dc3c3d', icon: '■', label: 'Retire' },
} as const;

export function WearBar({ usage }: { usage: ShoeUsage }) {
  const theme = useTheme();
  const pct = Math.min(100, Math.round(usage.wearFraction * 100));
  const s = STATUS[usage.wear];
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
      <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: s.color }]} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        <ThemedText type="small" style={{ color: s.color }}>
          {s.icon}
        </ThemedText>{' '}
        {s.label} · {pct}%
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 4 },
  fill: { height: 8, borderRadius: 4 },
});
