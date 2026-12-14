import { Pressable, ScrollView, View } from 'react-native';

import type { TopicBar, TopicPage, TopicStep } from '@/application/use-cases/GetTopicPage';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { Locale, Translate } from '@/i18n';
import { countedKey } from '@/i18n/plural';

import { AppText } from '../components/AppText';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { CountPill } from '../components/CountPill';
import { dayWordOf } from '../components/dayWord';
import { periodLabel } from '../components/periodLabel';
import { RoundBack } from '../components/RoundBack';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';

/** Six bars or fewer carry their counts; more carry only the tallest one's and now's (canvas variant A). */
const ALL_COUNTS_UP_TO = 6;

/** A block's title on this page: the week's blocks' own, 18 in the display face. */
const BLOCK_TITLE = { fontSize: 18, lineHeight: 23, letterSpacing: -0.3 } as const;

/**
 * One topic's page, opened from a tile of "Your topics" (owner's pick,
 * 2026-12-14, canvas variant D): how many entries of the period carry it,
 * the period as one row of bars in a step that fits it, the topics that come up in the same entries
 * with their counts in badges, the two newest of them, and a button to all
 * of them in the journal.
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
      {/*
        The count in the title's row, in the journal's own pill (owner's word,
        2026-12-14): the number the page is about, set apart from the period.
        A long topic pushes it to the next line rather than squeezing either.
      */}
      <View style={{ gap: 6, marginBottom: 18 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8 }}>
          <AppText variant="display" style={{ flexShrink: 1 }}>
            {page.tag}
          </AppText>
          <CountPill value={page.entryCount} label={t(countedKey('feed.entry', page.entryCount, props.locale))} />
        </View>
        <AppText variant="body" color="inkSoft">
          {period}
        </AppText>
      </View>

      {/* The bars without a title or a caption (owner's word, 2026-12-14): the labels under them say what they are. */}
      <Card>
        <StepBars bars={page.bars} step={page.step} locale={props.locale} t={t} />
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
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  borderWidth: 1,
                  borderColor: theme.palette.line,
                  borderRadius: theme.radii.pill,
                  paddingLeft: 14,
                  paddingRight: 8,
                  backgroundColor: pressed ? theme.palette.lineSoft : theme.palette.paper,
                })}
              >
                <AppText variant="body" style={{ flexShrink: 1 }}>
                  {other.tag}
                </AppText>
                <CountBadge value={other.entryCount} />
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

      {/*
        A small button in the middle rather than a link at the edge (owner's
        word, 2026-12-14): the months' "Show all" pill, a size down, with the
        finger's full reach around it.
      */}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          props.onSeeAll(page.tag);
        }}
        hitSlop={{ top: 4, bottom: 4 }}
        style={({ pressed }) => ({
          alignSelf: 'center',
          marginTop: 18,
          minHeight: 36,
          justifyContent: 'center',
          borderRadius: theme.radii.pill,
          borderWidth: 1,
          borderColor: theme.palette.line,
          backgroundColor: pressed ? theme.palette.lineSoft : theme.palette.paper,
          paddingHorizontal: 16,
        })}
      >
        <AppText variant="secondary" align="center">
          {t('topic.all')}
        </AppText>
      </Pressable>
    </ScrollView>
  );
}

/**
 * How many entries share a topic, in a small round badge at the chip's end
 * (owner's word, 2026-12-14). A quiet fill: the count is the person's own,
 * not a notice.
 */
function CountBadge(props: { readonly value: number }): React.JSX.Element {
  const theme = useTheme();

  return (
    <View
      style={{
        minWidth: 26,
        height: 26,
        borderRadius: 13,
        paddingHorizontal: 7,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.palette.range,
      }}
    >
      <AppText variant="numeric" maxScale={1.2} style={{ fontSize: 12, lineHeight: 16 }}>
        {String(props.value)}
      </AppText>
    </View>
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
/**
 * The period as one row of bars (owner's pick, 2026-12-14, canvas variant A
 * "a step for the period"): weeks for a month or less, months, quarters or
 * years for longer, so a long period never runs out of room. The bar that
 * holds today is in ink; a step without the topic is a flat line.
 */
function StepBars(props: {
  readonly bars: readonly TopicBar[];
  readonly step: TopicStep;
  readonly locale: Locale;
  readonly t: Translate;
}): React.JSX.Element {
  const theme = useTheme();
  const { bars, step } = props;
  const few = bars.length <= ALL_COUNTS_UP_TO;
  const most = Math.max(0, ...bars.map((bar) => bar.entryCount));
  const tallest = bars.findIndex((bar) => bar.entryCount === most);
  // The drawing's three sizes: weeks are short, a few long steps tall, many long steps in between.
  const height = step === 'week' ? 64 : few ? 96 : 80;
  const labelSize = step === 'week' ? 12 : few ? 13 : 11;
  const years = new Set(bars.map((bar) => bar.start.getFullYear())).size > 1;
  const withYear = step === 'quarter' || (step === 'month' && years);
  const spoken = bars
    .map((bar) => `${spokenLabelOf(bar, step, years, props.locale, props.t)} ${String(bar.entryCount)}`)
    .join(', ');

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={props.t('topic.barsSpoken', { list: spoken })}
      style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}
    >
      {bars.map((bar, index) => {
        const ink = bar.current ? 'ink' : 'inkFaint';
        const counted = few || index === tallest || bar.current;
        const yearShown =
          withYear && (index === 0 || bar.start.getMonth() === 0) ? String(bar.start.getFullYear()) : '';

        return (
          <View key={bar.start.getTime()} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 6 }}>
            <AppText
              variant="numeric"
              color={bar.current ? 'ink' : 'inkSoft'}
              maxScale={1.2}
              style={{ fontSize: 12, lineHeight: 16 }}
            >
              {counted && most > 0 ? String(bar.entryCount) : ' '}
            </AppText>
            <View style={{ height, width: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
              {bar.entryCount === 0 ? (
                <View
                  style={{
                    width: '60%',
                    maxWidth: 30,
                    height: 2,
                    borderRadius: 1,
                    backgroundColor: theme.palette.line,
                  }}
                />
              ) : (
                <View
                  style={{
                    width: '60%',
                    maxWidth: 30,
                    height: Math.max(4, Math.round((bar.entryCount / most) * height)),
                    borderRadius: 4,
                    backgroundColor: theme.palette[bar.current ? 'ink' : 'inkFaint'],
                  }}
                />
              )}
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText
                variant="secondary"
                color={ink}
                numberOfLines={1}
                shrinkTo={0.8}
                maxScale={1.2}
                style={{ fontSize: labelSize, lineHeight: labelSize + 4 }}
              >
                {labelOf(bar, step, few, props.locale, props.t)}
              </AppText>
              {withYear ? (
                <AppText variant="secondary" color="inkFaint" maxScale={1.2} style={{ fontSize: 11, lineHeight: 14 }}>
                  {yearShown === '' ? ' ' : yearShown}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** What stands under a bar: "7 Dec", "Jul", "Q3", "2026". */
function labelOf(bar: TopicBar, step: TopicStep, few: boolean, locale: Locale, t: Translate): string {
  switch (step) {
    case 'week':
      return bar.start.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    case 'month': {
      const short = bar.start.toLocaleDateString(locale, { month: 'short' });

      // Twelve bars are too narrow for a four-letter short name with its dot: three letters, as the drawing has them.
      return few ? short : short.replace('.', '').slice(0, 3);
    }
    case 'quarter':
      return t('topic.quarter', { n: quarterOf(bar.start) });
    case 'year':
      return String(bar.start.getFullYear());
  }
}

/** A bar as a screen reader says it: "from 7 December", "July", "Q3 2026". */
function spokenLabelOf(bar: TopicBar, step: TopicStep, years: boolean, locale: Locale, t: Translate): string {
  switch (step) {
    case 'week':
      return t('topic.weekFrom', { date: bar.start.toLocaleDateString(locale, { day: 'numeric', month: 'long' }) });
    case 'month':
      return bar.start.toLocaleDateString(locale, years ? { month: 'long', year: 'numeric' } : { month: 'long' });
    case 'quarter':
      return t('topic.quarterSpoken', { n: quarterOf(bar.start), year: bar.start.getFullYear() });
    case 'year':
      return String(bar.start.getFullYear());
  }
}

function quarterOf(date: Date): number {
  return Math.floor(date.getMonth() / 3) + 1;
}

function timeOf(date: Date, locale: Locale): string {
  return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}
