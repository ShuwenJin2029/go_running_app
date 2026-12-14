import {
  assignShoe,
  daysBetween,
  formatDistance,
  formatPace,
  isRun,
  suggestShoe,
  weekDays,
  workoutForRun,
  type Shoe,
} from '@go/shared';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAppData } from '@/hooks/use-app-data';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

const shoeName = (s: Shoe) => s.nickname ?? `${s.brand} ${s.model}`;

export default function TodayScreen() {
  const theme = useTheme();
  const { data, error, refreshing, reload } = useAppData();
  const [busy, setBusy] = useState(false);

  if (error) return <Centered text={`Couldn't load your data: ${error}`} />;
  if (!data) return <Centered text="Loading…" />;

  const { today, unit, plan, workouts, activities, shoes } = data;
  const days = weekDays(today, workouts, activities);
  const todayPlan = days.find((d) => d.date === today)?.workouts ?? [];
  const weekActual = days.reduce((s, d) => s + d.runs.reduce((a, r) => a + r.distanceM, 0), 0);
  const weekPlanned = days.reduce((s, d) => s + d.workouts.reduce((a, w) => a + (w.plannedDistanceM ?? 0), 0), 0);

  const latest = activities.filter(isRun).sort((a, b) => b.startLocal.localeCompare(a.startLocal))[0];
  const latestPlan = latest ? workoutForRun(latest, workouts) : null;
  const suggestion =
    latest && !latest.shoeId
      ? suggestShoe(
          latestPlan && latestPlan.workoutType !== 'rest' ? latestPlan.workoutType : 'easy',
          shoes,
          activities.filter((a) => a.startLocal < latest.startLocal),
        )
      : null;
  const activeShoes = shoes.filter((s) => s.status === 'active');

  async function tag(shoeId: string) {
    if (!latest) return;
    setBusy(true);
    try {
      await assignShoe(supabase!, latest.id, shoeId);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  const card = [styles.card, { backgroundColor: theme.backgroundElement }];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} />}>
          {plan?.raceDate && (
            <View style={styles.row}>
              <ThemedText type="smallBold">{plan.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {Math.max(0, daysBetween(today, plan.raceDate))} days to go
              </ThemedText>
            </View>
          )}

          <View style={card}>
            <ThemedText type="small" themeColor="textSecondary">
              Today
            </ThemedText>
            <ThemedText type="subtitle">
              {todayPlan.length ? todayPlan.map((w) => w.title).join(' + ') : 'Nothing planned'}
            </ThemedText>
            {todayPlan
              .filter((w) => w.description)
              .map((w) => (
                <ThemedText key={w.id} type="small" themeColor="textSecondary">
                  {w.description}
                </ThemedText>
              ))}
          </View>

          <View style={card}>
            <ThemedText type="small" themeColor="textSecondary">
              This week
            </ThemedText>
            <ThemedText type="smallBold">
              {formatDistance(weekActual, unit)} of {formatDistance(weekPlanned, unit)} planned
            </ThemedText>
          </View>

          {latest && (
            <View style={card}>
              <ThemedText type="small" themeColor="textSecondary">
                Latest run · {latest.startLocal.slice(0, 16)}
              </ThemedText>
              <ThemedText type="smallBold">
                {formatDistance(latest.distanceM, unit)} · {formatPace(latest.distanceM, latest.durationS, unit)}/{unit}
                {latestPlan ? ` · ${latestPlan.title}` : ''}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {latest.shoeId
                  ? `Shoe: ${shoeName(shoes.find((s) => s.id === latest.shoeId) ?? ({ brand: '?', model: '' } as Shoe))}`
                  : suggestion
                    ? `Suggested: ${shoeName(suggestion.shoe)}`
                    : 'Which shoe did you wear?'}
              </ThemedText>
              <View style={styles.chips}>
                {activeShoes.map((s) => {
                  const selected = latest.shoeId === s.id;
                  const suggested = suggestion?.shoe.id === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      disabled={busy || selected}
                      onPress={() => tag(s.id)}
                      style={[
                        styles.chip,
                        { borderColor: theme.backgroundSelected },
                        (selected || suggested) && { backgroundColor: theme.backgroundSelected },
                      ]}>
                      <ThemedText type="small">
                        {selected ? '✓ ' : suggested ? '★ ' : ''}
                        {shoeName(s)}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Centered({ text }: { text: string }) {
  return (
    <ThemedView style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
      <ThemedText themeColor="textSecondary">{text}</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  safeArea: { flex: 1, maxWidth: MaxContentWidth },
  scroll: { padding: Spacing.three, gap: Spacing.three, paddingBottom: BottomTabInset + Spacing.three },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  card: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.one },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.two },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
});
