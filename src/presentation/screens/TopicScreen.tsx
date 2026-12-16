import { Pressable, ScrollView, View } from 'react-native';

import { chosenByDefault, type TopicBar, type TopicPage, type TopicStep } from '@/application/use-cases/GetTopicPage';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { Locale, Translate } from '@/i18n';
import { countedKey } from '@/i18n/plural';

import { AppText } from '../components/AppText';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { CountPill } from '../components/CountPill';
import { dayWordOf } from '../components/dayWord';
import { periodLabel } from '../components/periodLabel';
import { RoundBack } from '../components/RoundBack';
import { ShowAllPill } from '../components/ShowAllPill';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';

/** Six bars or fewer carry their counts; more carry only the tallest one's and now's (canvas variant A). */
const ALL_COUNTS_UP_TO = 6;

/** How many of a step's entries the list shows before "Show all" (owner's word, 2026-12-16). */
const ENTRIES_SHOWN = 5;

/** A block's title on this page: the week's blocks' own, 18 in the display face. */
const BLOCK_TITLE = { fontSize: 18, lineHeight: 23, letterSpacing: -0.3 } as const;

/**
 * One topic's page, opened from a tile of "Your topics" (owner's pick,
 * 2026-12-14, canvas variant D): how many entries of the period carry it,
 * the period as one row of bars in a step that fits it, and the entries of
 * the bar that is chosen.
 *
 * A tap on a bar chooses it (owner's word, 2026-12-16): it turns ink, the
 * one before it goes grey, and the list under the chart becomes that step's
 * entries: its five newest, and "Show all" under them for the rest. The
 * page opens on the bar that holds today. "Often together with" went the
 * same day, and so did the button to all of the topic's entries in the
 * journal, which stood under "Show all" and read as a second one.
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
  /** Where the chosen bar begins; null for the one the page opens on. */
  readonly chosen: Date | null;
  /** True once "Show all" opened the chosen bar's whole list. */
  readonly allShown: boolean;
  readonly onBack: () => void;
  readonly onChoose: (start: Date) => void;
  readonly onShowAll: () => void;
  readonly onOpenEntry: (entry: MoodEntry) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { page, t } = props;
  const period = periodLabel({ from: page.from, to: page.to }, props.locale, {
    earliest: props.earliest,
    today: props.today,
  });
  const chosenAt = chosenIndexOf(page.bars, props.chosen);
  const chosen = page.bars[chosenAt] ?? null;
  const listed = chosen === null ? [] : props.allShown ? chosen.entries : chosen.entries.slice(0, ENTRIES_SHOWN);
  const more = chosen !== null && listed.length < chosen.entries.length;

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
        <StepBars
          bars={page.bars}
          step={page.step}
          chosen={chosenAt}
          locale={props.locale}
          t={t}
          onChoose={(bar) => {
            props.onChoose(bar.start);
          }}
        />
      </Card>

      {chosen === null ? null : (
        <View style={{ gap: 10, marginTop: 6 }}>
          <AppText variant="display" style={BLOCK_TITLE}>
            {titleOf(chosen, page.step, props.locale, props.today, t)}
          </AppText>
          {listed.length === 0 ? (
            <AppText variant="body" color="inkSoft">
              {t('topic.none')}
            </AppText>
          ) : (
            listed.map((entry) => (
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
            ))
          )}
          {more ? (
            <ShowAllPill label={t('topic.showAll')} accessibilityLabel={t('topic.showAllLabel')} onPress={props.onShowAll} />
          ) : null}
        </View>
      )}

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
 * The period as one row of bars (owner's pick, 2026-12-14, canvas variant A
 * "a step for the period"): weeks for a month or less, months, quarters or
 * years for longer, so a long period never runs out of room. A step without
 * the topic is a flat line.
 *
 * Each bar is a button the height of its column, count and label included,
 * so a narrow bar is still a tall target; the chosen one is in ink (owner's
 * word, 2026-12-16).
 */
function StepBars(props: {
  readonly bars: readonly TopicBar[];
  readonly step: TopicStep;
  readonly chosen: number;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onChoose: (bar: TopicBar) => void;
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

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
      {bars.map((bar, index) => {
        const isChosen = index === props.chosen;
        const ink = isChosen ? 'ink' : 'inkFaint';
        const counted = few || index === tallest || isChosen;
        const yearShown =
          withYear && (index === 0 || bar.start.getMonth() === 0) ? String(bar.start.getFullYear()) : '';

        return (
          <Pressable
            key={bar.start.getTime()}
            accessibilityRole="button"
            accessibilityState={{ selected: isChosen }}
            accessibilityLabel={`${spokenLabelOf(bar, step, years, props.locale, props.t)}, ${String(bar.entryCount)} ${props.t(countedKey('feed.entry', bar.entryCount, props.locale))}`}
            onPress={() => {
              props.onChoose(bar);
            }}
            style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 6 }}
          >
            <AppText
              variant="numeric"
              color={isChosen ? 'ink' : 'inkSoft'}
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
                    backgroundColor: theme.palette[isChosen ? 'ink' : 'line'],
                  }}
                />
              ) : (
                <View
                  style={{
                    width: '60%',
                    maxWidth: 30,
                    height: Math.max(4, Math.round((bar.entryCount / most) * height)),
                    borderRadius: 4,
                    backgroundColor: theme.palette[ink],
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
          </Pressable>
        );
      })}
    </View>
  );
}

/** The bar the person chose, or the one the page opens on when none is chosen or it is gone. */
function chosenIndexOf(bars: readonly TopicBar[], chosen: Date | null): number {
  const at = chosen === null ? -1 : bars.findIndex((bar) => bar.start.getTime() === chosen.getTime());

  return at === -1 ? chosenByDefault(bars) : at;
}

/** What the list under the chart is called: "July", "July 2025", "Week of 7 December", "Q3 2026", "2025". */
function titleOf(bar: TopicBar, step: TopicStep, locale: Locale, today: Date, t: Translate): string {
  switch (step) {
    case 'week':
      return t('topic.weekTitle', { date: bar.start.toLocaleDateString(locale, { day: 'numeric', month: 'long' }) });
    case 'month': {
      const name = bar.start.toLocaleDateString(locale, { month: 'long' });
      const capitalised = `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`;

      // Joined by hand, as the week's month name is: with a year, Ukrainian
      // puts the month in the genitive and adds an abbreviation after it.
      return bar.start.getFullYear() === today.getFullYear()
        ? capitalised
        : `${capitalised} ${String(bar.start.getFullYear())}`;
    }
    case 'quarter':
      return t('topic.quarterSpoken', { n: quarterOf(bar.start), year: bar.start.getFullYear() });
    case 'year':
      return String(bar.start.getFullYear());
  }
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
