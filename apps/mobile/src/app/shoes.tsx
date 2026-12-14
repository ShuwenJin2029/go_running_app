import { formatDistance, shoeUsage } from '@go/shared';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WearBar } from '@/components/wear-bar';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAppData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';

export default function ShoesScreen() {
  const theme = useTheme();
  const { data, error, refreshing, reload } = useAppData();

  const usages = data
    ? data.shoes
        .filter((s) => s.status === 'active')
        .map((s) => shoeUsage(s, data.activities))
        .sort((a, b) => b.wearFraction - a.wearFraction)
    : [];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} />}>
          <ThemedText type="subtitle">Shoes</ThemedText>
          {error && <ThemedText>Couldn&apos;t load your shoes: {error}</ThemedText>}
          {data && usages.length === 0 && (
            <ThemedText themeColor="textSecondary">No active shoes. Add them on the web app.</ThemedText>
          )}
          {data &&
            usages.map((u) => (
              <View key={u.shoe.id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <ThemedText type="smallBold">{u.shoe.nickname ?? `${u.shoe.brand} ${u.shoe.model}`}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {u.shoe.nickname ? `${u.shoe.brand} ${u.shoe.model} · ` : ''}
                      {u.shoe.roles.join(' · ')}
                    </ThemedText>
                  </View>
                  <ThemedText type="smallBold">
                    {formatDistance(u.totalM, data.unit, 0)} / {formatDistance(u.shoe.retireAtM, data.unit, 0)}
                  </ThemedText>
                </View>
                <WearBar usage={u} />
              </View>
            ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  safeArea: { flex: 1, maxWidth: MaxContentWidth },
  scroll: { padding: Spacing.three, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.three },
  card: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
