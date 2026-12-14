import { Pressable, ScrollView, View } from 'react-native';

import type { TopicPage, TopicWeek } from '@/application/use-cases/GetTopicPage';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { Locale, Translate } from '@/i18n';
import { countedKey } from '@/i18n/plural';

import { AppText } from '../components/AppText';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { dayWordOf } from '../components/dayWord';
import { periodLabel } from '../components/periodLabel';
import { RoundBack } from '../components/RoundBack';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';

/** The tallest bar, the week with the most entries. */
const BARS_HEIGHT = 64;

/** A block's title on this page: the week's blocks' own, 18 in the display face. */
const BLOCK_TITLE = { fontSize: 18, lineHeight: 23, letterSpacing: -0.3 } as const;

/**
 * One topic's page, opened from a tile of "Your topics" (owner's pick,
 * 2026-12-14, canvas variant D): how many entries of the period carry it,
 * twelve weeks of it as bars, the topics that come up in the same entries,
 * the two newest of them, and the way to all of them in the journal.
 *
 * No mood and no emotion: the owner turned down moods beside topics the same
 * day, and the page stays on what was talked about.
 */
export function TopicScreen(props: {
  readonly page: TopicPage;
  readonly locale: Locale;
  readonly today: Date;
  /** The first entry ever written, for the period's label. */
  readonly earliest: Date;
  readonly t: Translate;
  readonly onBack: () => void;
  readonly onOpenTopic: (topic: string) => void;
  readonly onOpenEntry: (entry: MoodEntry) => void;
  readonly onSeeAll: (topic: string) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { page, t } = props;
  const entries = `${String(page.entryCount)} ${t(countedKey('feed.entry', page.entryCount, props.locale))}`;
  const period = periodLabel({ from: page.from, to: page.to }, props.locale, {
    earliest: props.earliest,
    today: props.today,
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.palette.canvas }}
      contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: TAB_BAR_ROOM }}
    >
      <RoundBack t={t} onPress={props.onBack} />
      <View style={{ gap: 6, marginBottom: 18 }}>
        <AppText variant="display">{page.tag}</AppText>
        <AppText variant="body" color="inkSoft">
          {`${entries} · ${period}`}
        </AppText>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
          <AppText variant="display" style={{ ...BLOCK_TITLE, flexShrink: 1 }}>
            {t('topic.weeks')}
          </AppText>
          <AppText variant="secondary" color="inkFaint" style={{ fontSize: 13, lineHeight: 18 }}>
            {t('topic.weeksSpan', { n: page.weeks.length })}
          </AppText>
        </View>
        <WeekBars weeks={page.weeks} locale={props.locale} t={t} />
        <AppText variant="secondary" color="inkSoft" style={{ fontSize: 13, lineHeight: 18 }}>
          {t('topic.barMeans')}
        </AppText>
      </Card>

      {page.together.length === 0 ? null : (
        <Card>
          <AppText variant="display" style={BLOCK_TITLE}>
            {t('topic.together')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {page.together.map((other) => (
              <Pressable
                key={other.tag}
                accessibilityRole="button"
                accessibilityLabel={t(countedKey('topic.togetherSpoken', other.entryCount, props.locale), {
                  topic: other.tag,
                  n: other.entryCount,
                })}
                onPress={() => {
                  props.onOpenTopic(other.tag);
                }}
                style={({ pressed }) => ({
                  minHeight: 44,
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: theme.palette.line,
                  borderRadius: theme.radii.pill,
                  paddingHorizontal: 14,
                  backgroundColor: pressed ? theme.palette.lineSoft : theme.palette.paper,
                })}
              >
                <AppText variant="body">
                  {`${other.tag} `}
                  <AppText variant="body" color="inkFaint">
                    {String(other.entryCount)}
                  </AppText>
                </AppText>
              </Pressable>
            ))}
          </View>
        </Card>
      )}

      {page.latest.length === 0 ? null : (
        <View style={{ gap: 10, marginTop: 6 }}>
          <AppText variant="display" style={BLOCK_TITLE}>
            {t('topic.latest')}
          </AppText>
          {page.latest.map((entry) => (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              onPress={() => {
                props.onOpenEntry(entry);
              }}
              style={({ pressed }) => ({
                borderWidth: 1,
                borderColor: theme.palette.line,
                borderRadius: theme.radii.card,
                backgroundColor: pressed ? theme.palette.lineSoft : theme.palette.paper,
                paddingVertical: 16,
                paddingHorizontal: 20,
                gap: 6,
              })}
            >
              <AppText variant="secondary" color="inkSoft">
                {`${dayWordOf(entry.createdAt, props.today, props.locale, t)} · ${timeOf(entry.createdAt, props.locale)}`}
              </AppText>
              <AppText variant="body" numberOfLines={2}>
                {entry.cleanTranscript}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}

      <Pressable
        accessibilityRole="link"
        onPress={() => {
          props.onSeeAll(page.tag);
        }}
        style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 10 }}
      >
        <AppText variant="body" color="accentInk">
          {`${t('topic.all')} ›`}
        </AppText>
      </Pressable>
    </ScrollView>
  );
}

/** A block of the page: the week's card, paper on the canvas. */
function Card(props: { readonly children: React.ReactNode }): React.JSX.Element {
  const theme = useTheme();

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.palette.line,
        backgroundColor: theme.palette.paper,
        borderRadius: theme.radii.card,
        padding: 20,
        gap: 12,
        marginBottom: 14,
      }}
    >
      {props.children}
    </View>
  );
}

/**
 * A bar a week, as tall as its entries against the busiest week; a week
 * without the topic is a thin tick on the line, so it reads as nothing rather
 * than as missing. This week is the dark one.
 */
function WeekBars(props: {
  readonly weeks: readonly TopicWeek[];
  readonly locale: Locale;
  readonly t: Translate;
}): React.JSX.Element {
  const theme = useTheme();
  const most = Math.max(0, ...props.weeks.map((week) => week.entryCount));
  const first = props.weeks[0];
  const now = props.weeks.at(-1)?.entryCount ?? 0;

  return (
    <View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={props.t('topic.weeksSpoken', { most, now })}
        style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: BARS_HEIGHT }}
      >
        {props.weeks.map((week, index) => {
          const thisWeek = index === props.weeks.length - 1;

          return week.entryCount === 0 || most === 0 ? (
            <View
              key={week.start.getTime()}
              style={{ width: 18, height: 2, borderRadius: 1, backgroundColor: theme.palette.line }}
            />
          ) : (
            <View
              key={week.start.getTime()}
              style={{
                width: 18,
                height: Math.max(4, Math.round((week.entryCount / most) * BARS_HEIGHT)),
                borderRadius: 3,
                backgroundColor: thisWeek ? theme.palette.ink : theme.palette.inkFaint,
              }}
            />
          );
        })}
      </View>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          gap: 12,
          borderTopWidth: 1,
          borderTopColor: theme.palette.lineSoft,
          paddingTop: 8,
          marginTop: 4,
        }}
      >
        <AppText variant="secondary" color="inkFaint" style={{ fontSize: 12, lineHeight: 16 }}>
          {first === undefined ? '' : first.start.toLocaleDateString(props.locale, { day: 'numeric', month: 'short' })}
        </AppText>
        <AppText variant="secondary" color="inkFaint" style={{ fontSize: 12, lineHeight: 16 }}>
          {props.t('topic.thisWeek')}
        </AppText>
      </View>
    </View>
  );
}

function timeOf(date: Date, locale: Locale): string {
  return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}
