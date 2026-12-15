import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { WeekSummary } from '@/application/use-cases/GetWeekSummary';
import type {
  CompanionPattern,
  DaysPattern,
  MoodPattern,
} from '@/application/use-cases/FindMoodPatterns';
import type { EmotionCount } from '@/application/use-cases/GetVocabularyGrowth';
import type { PastMonth } from '@/application/use-cases/GetPastMonths';
import type { EmotionVocabulary } from '@/domain/entities/EmotionVocabulary';
import type { Theme } from '@/application/use-cases/GetWeekThemes';
import { countedKey } from '@/i18n/plural';
import type { Milestone } from '@/domain/entities/Milestone';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { MoodChartView } from '@/domain/ports/ISettings';
import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { LockOverlay, lockLabel } from '../components/LockGlass';
import { MoodDaysChart } from '../components/MoodDaysChart';
import { RoundBack } from '../components/RoundBack';

import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';
import { emotionLabel, emotionTint } from '../components/emotionDisplay';
import type { JournalFocus } from './journalFilter';
import { monthsSection, quietLineKey, topicsSection } from './weekTopics';

/** The steps, which stay in place greyed rather than disappearing. */
const STEP = 34;

export interface StatsView {
  readonly week: WeekSummary;
  readonly themes: readonly Theme[];
  /** The week's emotions, the most frequent first, five at most. */
  readonly emotions: readonly EmotionCount[];
  /** Every finished month worth a piece, newest first; the block shows the newest. */
  readonly months: readonly PastMonth[];
  /** At most two: the month's best or hardest days, then a topic's emotion. */
  readonly patterns: readonly MoodPattern[];
  /** How many weeks back this is. Zero is the current one. */
  readonly weeksBack: number;
  /**
   * Where the arrows lead, in weeks back: the nearest week with entries on
   * either side, or null where the arrow leads nowhere.
   */
  readonly earlierWeeksBack: number | null;
  readonly laterWeeksBack: number | null;
  /** True while a plan or its free days are running. The store decides. */
  readonly hasNarrativeAccess: boolean;
}

/**
 * The week that happened. The vocabulary that is changing is its own screen,
 * one link away, exactly as the drawing has it — they answer different
 * questions, and stacking them made the second read as a footnote to the first.
 *
 * **No headline number.** An average of feelings means nothing and reads as a
 * verdict. The entry count is not that: it says how much there is to read.
 */
export function StatsScreen(props: {
  readonly view: StatsView | null;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onBack: () => void;
  readonly onEarlierWeek: () => void;
  readonly onLaterWeek: () => void;
  /** One month's page, from its row in the months block. */
  readonly onOpenMonthOf: (monthStart: Date) => void;
  /** For whether a month's name needs its year. */
  readonly today: Date;
  /** "Your emotions" over the given days: the week's block opens it on its own week. */
  readonly onOpenEmotionsOf: (period: { readonly from: Date; readonly to: Date }) => void;
  /** Every past month, each written back (owner's word, 2026-10-06). */
  readonly onOpenMonths: () => void;
  /** "Your topics", the whole journal's five, from the topics block's title. */
  readonly onOpenTopics: () => void;
  /** The week's mood as bars or a line, remembered in the settings. */
  readonly chartView: MoodChartView;
  readonly onChartView: (view: MoodChartView) => void;
  /** A quiet current week offers to say something now. */
  readonly onRecord: () => void;
  readonly onOpenSubscription: () => void;
  /** Opens the journal on a pattern's days (owner's word, 2026-10-14), or on a day chosen on the chart. */
  readonly onOpenEntries: (focus: JournalFocus) => void;
  /** The one entry of a day chosen on the chart (owner's word, 2026-12-15). */
  readonly onOpenEntry: (entry: MoodEntry) => void;
  /**
   * Every milestone; the chart marks the week's. The list and "mark an event"
   * left this screen on 2026-09-30 (owner's word): events wait for a better
   * home, and until then they are made nowhere and only shown.
   */
  readonly milestones: readonly Milestone[];
  /** For the emotions' colours, as "Your emotions" draws them. */
  readonly vocabulary: EmotionVocabulary;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { view, t } = props;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.palette.canvas }}
      contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: TAB_BAR_ROOM }}
    >
      <RoundBack t={t} onPress={props.onBack} />
      {/* "Your week" over the week's dates (owner's word, 2026-10-14); the
          dates alone had been the title since 2026-09-22. */}
      <PeriodHeader
        title={t('stats.yourWeek')}
        range={view === null ? '' : rangeOf(view.week, props.locale)}
        canGoBack={(view?.earlierWeeksBack ?? null) !== null}
        canGoForward={(view?.laterWeeksBack ?? null) !== null}
        backLabel={t('stats.previousWeek')}
        forwardLabel={t('stats.nextWeek')}
        onBack={props.onEarlierWeek}
        onForward={props.onLaterWeek}
      />

      {view === null ? null : (
        /* The mood is a card of its own since 2026-12-14 (owner's word), a
           quiet week included: the card stays and says so inside it, where
           a quiet week used to be a line of its own. */
        <View style={{ marginTop: 26, marginBottom: 26 }}>
          <MoodDaysChart
            days={view.week.days}
            entries={view.week.entries}
            milestones={props.milestones}
            dayLabels={view.week.days.map((day) => weekdayOf(day.date, props.locale))}
            locale={props.locale}
            t={t}
            view={props.chartView}
            onView={props.onChartView}
            legend
            quietLine={t(view.weeksBack === 0 ? 'stats.quietWeek' : 'stats.quietPast')}
            onRecord={view.weeksBack === 0 ? props.onRecord : null}
            readsWords={view.hasNarrativeAccess}
            onOpenEntry={props.onOpenEntry}
            onOpenDay={(label, entryIds) => {
              props.onOpenEntries({ label, entryIds });
            }}
          />
        </View>
      )}

      {view === null ? null : (
        <>
          {/* The week's own prose went on 2026-10-01 (owner's word): the month
              says it, on home and the page behind its card. The entry count
              under the chart went the same day. A quiet week has no pattern
              to tell. */}
          {view.week.entryCount === 0 ? null : (
            <Pattern
              view={view}
              locale={props.locale}
              t={t}
              onOpenSubscription={props.onOpenSubscription}
              onOpenEntries={props.onOpenEntries}
            />
          )}
          {/*
            * The topics and the emotions stay in a quiet week too (owner's
            * word, 2026-12-14), each saying the chart's line, so the page keeps
            * its shape and what sits behind their titles is still one tap away.
            * "Your topics" is a paid part, as the topics are.
            */}
          {topicsSection(view) === 'locked' ? (
            <TopicsLocked t={t} onOpenSubscription={props.onOpenSubscription} />
          ) : (
            <Themes
              themes={view.themes}
              locale={props.locale}
              t={t}
              quietLine={t(quietLineKey('topics', { entryCount: view.week.entryCount, weeksBack: view.weeksBack }))}
              onOpen={view.hasNarrativeAccess ? props.onOpenTopics : undefined}
            />
          )}
          <WeekEmotions
            emotions={view.emotions}
            vocabulary={props.vocabulary}
            locale={props.locale}
            t={t}
            quietLine={t(quietLineKey('emotions', { entryCount: view.week.entryCount, weeksBack: view.weeksBack }))}
            onOpen={() => {
              props.onOpenEmotionsOf({ from: view.week.weekStart, to: view.week.weekEnd });
            }}
          />
        </>
      )}

      {/*
        * The months, under any week, a quiet one too: a Monday with nothing
        * in it yet must not hide them. A block since 2026-12-14 (owner's
        * word), where two buttons were: "Your emotions" is reached from the
        * week's emotions now.
        */}
      {view === null ? null : (
        <Months
          section={monthsSection(view)}
          months={view.months}
          locale={props.locale}
          today={props.today}
          t={t}
          onOpenAll={props.onOpenMonths}
          onOpen={props.onOpenMonthOf}
          onOpenSubscription={props.onOpenSubscription}
        />
      )}
    </ScrollView>
  );
}

/**
 * Title, the period under it, and two steps that stay where they are when they
 * cannot be taken — greyed rather than gone. A control that disappears moves
 * everything beside it and leaves the person wondering whether they mis-tapped.
 *
 * Shared with the vocabulary screen, which wears the same header.
 */
export function PeriodHeader(props: {
  readonly title: string;
  readonly range: string;
  readonly canGoBack: boolean;
  readonly canGoForward: boolean;
  readonly backLabel: string;
  readonly forwardLabel: string;
  readonly onBack: () => void;
  readonly onForward: () => void;
}): React.JSX.Element {
  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 4,
        }}
      >
        {/* Wraps before it runs under the arrows: the Ukrainian "last week"
            is a display line and a half at the phone's width. */}
        <AppText variant="display" style={{ flex: 1, marginRight: 12 }}>
          {props.title}
        </AppText>
        <View style={{ flexDirection: 'row', gap: 6, flexShrink: 0 }}>
          <Step
            glyph="‹"
            enabled={props.canGoBack}
            label={props.backLabel}
            onPress={props.onBack}
          />
          <Step
            glyph="›"
            enabled={props.canGoForward}
            label={props.forwardLabel}
            onPress={props.onForward}
          />
        </View>
      </View>
      {props.range.length === 0 ? null : (
        <AppText variant="secondary" color="inkSoft">
          {props.range}
        </AppText>
      )}
    </>
  );
}

function Step(props: {
  readonly glyph: string;
  readonly enabled: boolean;
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const frame = {
    width: STEP,
    height: STEP,
    borderRadius: STEP,
    borderWidth: 1,
    borderColor: theme.palette.line,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };

  if (!props.enabled) {
    return (
      <View style={frame}>
        <AppText variant="body" color="inkFaint">
          {props.glyph}
        </AppText>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      hitSlop={8}
      style={[frame, { backgroundColor: theme.palette.paper }]}
    >
      <AppText variant="body">{props.glyph}</AppText>
    </Pressable>
  );
}

/**
 * One pattern, the widest one, and only for someone who is past the paywall.
 *
 * The sentence says two things happened together and stops there. Days with a
 * walk being better days does not mean the walk made them better, and §7.9
 * forbids Vidlun advising anyone to take one.
 */
function Pattern(props: {
  readonly view: StatsView;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpenSubscription: () => void;
  readonly onOpenEntries: (focus: JournalFocus) => void;
}): React.JSX.Element | null {
  const theme = useTheme();
  const pattern = props.view.patterns[0];

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.palette.line,
        backgroundColor: theme.palette.paper,
        borderRadius: 22,
        padding: 20,
        marginBottom: 26,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
        <Bulb colour={theme.palette.inkFaint} />
        <AppText variant="caption" color="inkFaint">
          {props.t('stats.patternTitle')}
        </AppText>
      </View>
      {pattern === undefined ? (
        /*
         * Shown to everyone, paid or not. A week with no pattern is a fact
         * about the week rather than something withheld, and an empty space
         * where the card was last week reads as something having broken.
         */
        <AppText variant="body" color="inkSoft">
          {props.t('stats.patternNoneBody')}
        </AppText>
      ) : props.view.hasNarrativeAccess ? (
        <PatternWords
          patterns={props.view.patterns}
          locale={props.locale}
          t={props.t}
          onOpenEntries={props.onOpenEntries}
        />
      ) : (
        /*
         * Named as a thing that exists, never quoted. Lines the length of two
         * sentences stand where the words would be, under the same glass and
         * lock as the locked topics (owner's word, 2026-10-23), so the card
         * says plainly that a subscription opens it without a word of the
         * person's week behind the blur.
         */
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={lockLabel(props.t)}
          onPress={props.onOpenSubscription}
          style={{
            // Out to the card's edges, so the glass reads as the card's lower
            // half rather than a grey box floating inside it.
            marginHorizontal: -20,
            marginBottom: -20,
            borderBottomLeftRadius: 21,
            borderBottomRightRadius: 21,
            overflow: 'hidden',
          }}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ gap: 10, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 30 }}
          >
            {LOCKED_LINES.map((width) => (
              <View
                key={width}
                style={{
                  height: 12,
                  width,
                  borderRadius: 6,
                  backgroundColor: theme.palette.inkFaint,
                  opacity: 0.45,
                }}
              />
            ))}
          </View>
          <LockOverlay t={props.t} />
        </Pressable>
      )}
    </View>
  );
}

/**
 * The week's pattern in two sentences at most (owner's word, 2026-10-14):
 * what its best or hardest days had in common, then the emotion that kept a
 * topic company — the first sentence's topic when it has one, so the second
 * reads as its continuation. Under them, the way to those days in the journal.
 *
 * The sentence says "of the week" rather than naming a month, which it did
 * while the pattern was the month's (until 2026-11-06).
 */
function PatternWords(props: {
  readonly patterns: readonly MoodPattern[];
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpenEntries: (focus: JournalFocus) => void;
}): React.JSX.Element {
  const { t } = props;
  const days = props.patterns.find((each): each is DaysPattern => each.kind === 'days');
  const companion = props.patterns.find(
    (each): each is CompanionPattern => each.kind === 'companion',
  );
  const sentences: string[] = [];

  if (days !== undefined) {
    const hardest = days.side === 'hardest';
    const all = days.matching === days.total;

    sentences.push(
      t(
        all
          ? countedKey(hardest ? 'stats.patternHardestAll' : 'stats.patternBestAll', days.total, props.locale)
          : hardest
            ? 'stats.patternHardestSome'
            : 'stats.patternBestSome',
        { n: days.total, k: days.matching, tag: days.tag },
      ),
    );
  }

  if (companion !== undefined) {
    const same = companion.tag === days?.tag;
    // "Always, in all three" rather than "3 of 3": how a person says it.
    const always = companion.matching === companion.total;

    sentences.push(
      t(
        same
          ? always
            ? 'stats.patternCompanionSameAll'
            : 'stats.patternCompanionSame'
          : always
            ? 'stats.patternCompanionAll'
            : 'stats.patternCompanion',
        {
          tag: companion.tag,
          emotion: emotionLabel(companion.emotionId, t),
          k: companion.matching,
          n: companion.total,
        },
      ),
    );
  }

  const focus: JournalFocus | null =
    days !== undefined
      ? {
          label: t(days.side === 'hardest' ? 'feed.focusHardest' : 'feed.focusBest', { tag: days.tag }),
          entryIds: days.entryIds,
        }
      : companion !== undefined
        ? {
            label: t('feed.focusCompanion', {
              tag: companion.tag,
              emotion: emotionLabel(companion.emotionId, t),
            }),
            entryIds: companion.entryIds,
          }
        : null;

  return (
    <View style={{ gap: 12 }}>
      {/* A paragraph each: the two can be about different topics, and run together they read as one claim. */}
      {sentences.map((sentence) => (
        <AppText key={sentence} variant="body">
          {sentence}
        </AppText>
      ))}
      {focus === null ? null : (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => {
            props.onOpenEntries(focus);
          }}
        >
          <AppText variant="body" color="accentInk">
            {`${t(days !== undefined ? 'stats.patternOpenDays' : 'stats.patternOpenEntries')} ›`}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

/**
 * What the shapes under the frosted glass take from the paid card: a few
 * chips of made-up widths, so no topic or count of the person's week is
 * behind the blur — it only says that something is there.
 */
const LOCKED_CHIPS = [92, 64, 116, 78] as const;

/** Where the locked pattern's two sentences would be: three lines and a short one. */
const LOCKED_LINES = ['94%', '86%', '90%', '46%'] as const;

/**
 * A block of the week (owner's word, 2026-12-14): a card with its title in the
 * display face, and a chevron when the title leads somewhere.
 */
function Block(props: {
  readonly title: string;
  readonly onOpen?: () => void;
  /** Between the title and what follows; rows that carry their own padding take less. */
  readonly gap?: number;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const theme = useTheme();
  const heading = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <AppText variant="display" style={{ flex: 1, fontSize: 18, lineHeight: 23, letterSpacing: -0.3 }}>
        {props.title}
      </AppText>
      {props.onOpen === undefined ? null : (
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Path
            d="M9 6l6 6-6 6"
            stroke={theme.palette.inkFaint}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      )}
    </View>
  );

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.palette.line,
        backgroundColor: theme.palette.paper,
        borderRadius: theme.radii.card,
        padding: 20,
        marginBottom: 26,
        gap: props.gap ?? 16,
      }}
    >
      {props.onOpen === undefined ? (
        heading
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.title}
          hitSlop={8}
          onPress={props.onOpen}
          style={{ minHeight: 32, justifyContent: 'center' }}
        >
          {heading}
        </Pressable>
      )}
      {props.children}
    </View>
  );
}

/**
 * What a quiet block says in place of its rows (owner's word, 2026-12-14):
 * one line, set as the mood chart sets its own, and nothing under it. Grey
 * shapes under glass stood here for an evening and read as hidden values.
 */
function QuietLine(props: { readonly line: string }): React.JSX.Element {
  return (
    <AppText variant="body" color="inkSoft" align="center" style={{ paddingVertical: 8 }}>
      {props.line}
    </AppText>
  );
}

/** A topic or a made-up shape of one: an outlined pill, as topics are on the journal's cards. */
function Chip(props: { readonly children: React.ReactNode; readonly label?: string }): React.JSX.Element {
  const theme = useTheme();

  return (
    <View
      accessible={props.label !== undefined}
      accessibilityLabel={props.label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: theme.palette.line,
        borderRadius: theme.radii.pill,
        paddingVertical: 8,
        paddingHorizontal: 14,
      }}
    >
      {props.children}
    </View>
  );
}

/**
 * What the topics block looks like unpaid: the paid block's chips washed
 * out under the lock's veil, with the line and the way in over them, so the
 * block says plainly that a subscription opens it (owner's word,
 * 2026-10-23). The title stays readable; only what is behind it is hidden.
 */
function TopicsLocked(props: {
  readonly t: Translate;
  readonly onOpenSubscription: () => void;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <Block title={props.t('stats.topicsTitle')}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={lockLabel(props.t)}
        onPress={props.onOpenSubscription}
        style={{ minHeight: 108, borderRadius: 14, overflow: 'hidden', justifyContent: 'center' }}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
        >
          {LOCKED_CHIPS.map((width) => (
            <Chip key={width}>
              <View style={{ width: width - 28, height: 11, borderRadius: 6, backgroundColor: theme.palette.inkFaint, opacity: 0.45 }} />
            </Chip>
          ))}
        </View>
        <LockOverlay t={props.t} />
      </Pressable>
    </Block>
  );
}

/** The drawing's own bulb, which Feather has no equal of. */
function Bulb(props: { readonly colour: string }): React.JSX.Element {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        d="M12 3.4a6 6 0 0 1 3.5 10.9v1.6h-7v-1.6A6 6 0 0 1 12 3.4z"
        fill="none"
        stroke={props.colour}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M9.7 18.3h4.6M10.6 20.8h2.8"
        stroke={props.colour}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/**
 * What the week was about, as chips with a count each (owner's word,
 * 2026-12-14; a ring and its legend before). The words are the person's own
 * tags, so they are written as said. A week without topics keeps the block
 * with a line in place of the chips (owner's word, 2026-12-14), and the
 * title leads to "Your topics" either way.
 */
function Themes(props: {
  readonly themes: readonly Theme[];
  readonly locale: Locale;
  readonly t: Translate;
  /** Said in place of the chips when the week has no topics. */
  readonly quietLine: string;
  /** "Your topics"; absent without the subscription, which they are part of. */
  readonly onOpen: (() => void) | undefined;
}): React.JSX.Element {
  if (props.themes.length === 0) {
    return (
      <Block title={props.t('stats.topicsTitle')} onOpen={props.onOpen}>
        <QuietLine line={props.quietLine} />
      </Block>
    );
  }

  return (
    <Block title={props.t('stats.topicsTitle')} onOpen={props.onOpen}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {props.themes.map((each) => (
          <Chip
            key={each.tag}
            label={`${each.tag}: ${String(each.entryCount)} ${props.t(countedKey('stats.mention', each.entryCount, props.locale))}`}
          >
            <AppText variant="body">{each.tag}</AppText>
            <AppText variant="body" color="inkFaint">
              {String(each.entryCount)}
            </AppText>
          </Chip>
        ))}
      </View>
    </Block>
  );
}

/**
 * The week's emotions as rows with a bar each, measured against the most
 * frequent one (owner's word, 2026-12-14), in each emotion's own colour, as
 * "Your emotions" draws them. Its title leads to that screen. A week without
 * emotions keeps the block with a line in place of the rows (owner's word,
 * 2026-12-14).
 */
function WeekEmotions(props: {
  readonly emotions: readonly EmotionCount[];
  readonly vocabulary: EmotionVocabulary;
  readonly locale: Locale;
  readonly t: Translate;
  /** Said in place of the rows when the week has no emotions. */
  readonly quietLine: string;
  readonly onOpen: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const most = props.emotions[0]?.count ?? 0;

  if (most === 0) {
    return (
      <Block title={props.t('stats.emotionsTitle')} onOpen={props.onOpen}>
        <QuietLine line={props.quietLine} />
      </Block>
    );
  }

  return (
    <Block title={props.t('stats.emotionsTitle')} onOpen={props.onOpen}>
      <View style={{ gap: 14 }}>
        {props.emotions.map(({ id, count }) => {
          const label = emotionLabel(id, props.t);
          const entries = `${String(count)} ${props.t(countedKey('feed.entry', count, props.locale))}`;

          return (
            <View key={id} accessible accessibilityLabel={`${label}: ${entries}`} style={{ gap: 6 }}>
              {/* At a large text size the count drops under the name rather than breaking it mid-word. */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
                <AppText variant="body" style={{ flexShrink: 1 }}>
                  {label}
                </AppText>
                <AppText variant="body" color="inkSoft">
                  {entries}
                </AppText>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.palette.range, overflow: 'hidden' }}>
                <View
                  style={{
                    width: `${(count / most) * 100}%`,
                    height: '100%',
                    borderRadius: 4,
                    backgroundColor: emotionTint(id, props.vocabulary, theme) ?? theme.palette.inkSoft,
                  }}
                />
              </View>
            </View>
          );
        })}
      </View>
    </Block>
  );
}

/** The newest months the block shows; the rest are one tap away, behind "Show all" under them. */
const MONTHS_SHOWN = 2;

/** The mood band's order, the highest first, as the drawing reads it left to right. */
const BAND = [
  { level: 5, tone: 'mood5', label: 'mood.5' },
  { level: 4, tone: 'mood4', label: 'mood.4' },
  { level: 3, tone: 'mood3', label: 'mood.3' },
  { level: 2, tone: 'mood2', label: 'mood.2' },
  { level: 1, tone: 'mood1', label: 'mood.1' },
] as const;

/**
 * "Your months" as a block under the week (owner's word, 2026-12-14): the
 * newest finished months, each with its entries and a band of how its moods
 * were shared out. A row leads to that month's page, which without the
 * subscription is the plans, as from home's card. With more months than
 * the block shows, a "Show all" pill on a rule under them leads to every
 * month (owner's word, 2026-12-14, variant D on the Vidlun 1.11 canvas);
 * the title leads nowhere, so there is one way to the list, not two.
 */
function Months(props: {
  readonly section: 'open' | 'locked' | 'empty';
  readonly months: readonly PastMonth[];
  readonly locale: Locale;
  readonly today: Date;
  readonly t: Translate;
  readonly onOpenAll: () => void;
  readonly onOpen: (monthStart: Date) => void;
  readonly onOpenSubscription: () => void;
}): React.JSX.Element {
  const { t } = props;

  if (props.section === 'empty') {
    return (
      <Block title={t('months.title')}>
        <AppText variant="secondary" color="inkSoft">
          {t('months.empty')}
        </AppText>
      </Block>
    );
  }

  if (props.section === 'locked') {
    return <MonthsLocked t={t} onOpenSubscription={props.onOpenSubscription} />;
  }

  return (
    <Block title={t('months.title')} gap={8}>
      <View>
        {props.months.slice(0, MONTHS_SHOWN).map((month) => (
          <MonthRow
            key={month.monthStart.getTime()}
            month={month}
            locale={props.locale}
            today={props.today}
            t={t}
            onOpen={props.onOpen}
          />
        ))}
      </View>
      {props.months.length > MONTHS_SHOWN ? <ShowAll t={t} onPress={props.onOpenAll} /> : null}
    </Block>
  );
}

/** A pill on a rule, under the months the block shows, leading to all of them. */
function ShowAll(props: { readonly t: Translate; readonly onPress: () => void }): React.JSX.Element {
  const theme = useTheme();
  const rule = { flex: 1, height: 1, backgroundColor: theme.palette.line };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6 }}>
      <View style={rule} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.t('months.showAllLabel')}
        onPress={props.onPress}
        style={({ pressed }) => ({
          minHeight: 44,
          justifyContent: 'center',
          borderRadius: theme.radii.pill,
          borderWidth: 1,
          borderColor: theme.palette.line,
          backgroundColor: pressed ? theme.palette.lineSoft : theme.palette.paper,
          paddingHorizontal: 18,
          flexShrink: 1,
        })}
      >
        <AppText variant="body" style={{ textAlign: 'center' }}>
          {props.t('months.showAll')}
        </AppText>
      </Pressable>
      <View style={rule} />
    </View>
  );
}

/**
 * Where the locked block's months would be: a name, a count and a band of
 * made-up shares each, so nothing of the person's months is behind the glass.
 */
const LOCKED_MONTHS = [
  { name: 92, count: 70, shares: [2, 5, 4, 2, 1] },
  { name: 76, count: 82, shares: [1, 3, 6, 3, 2] },
] as const;

/**
 * The months block unpaid (owner's word, 2026-12-14): the title stays
 * readable, the rows sit washed out under the lock's veil with the line and
 * the way in, as the topics do. The months are a paid part, and so was every month's
 * page behind them.
 */
function MonthsLocked(props: { readonly t: Translate; readonly onOpenSubscription: () => void }): React.JSX.Element {
  const theme = useTheme();

  return (
    <Block title={props.t('months.title')} gap={8}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={lockLabel(props.t)}
        onPress={props.onOpenSubscription}
        style={{ minHeight: 120, borderRadius: 14, overflow: 'hidden', justifyContent: 'center' }}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {LOCKED_MONTHS.map((month) => (
            <View
              key={month.name}
              style={{ gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.palette.lineSoft }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ width: month.name, height: 11, borderRadius: 6, backgroundColor: theme.palette.inkFaint, opacity: 0.45 }} />
                <View style={{ width: month.count, height: 11, borderRadius: 6, backgroundColor: theme.palette.inkFaint, opacity: 0.45 }} />
              </View>
              <View style={{ flexDirection: 'row', height: 8, gap: 2, borderRadius: 4, overflow: 'hidden' }}>
                {BAND.map((band, at) => (
                  <View
                    key={band.level}
                    style={{ flex: month.shares[at] ?? 1, backgroundColor: theme.palette[band.tone] }}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
        <LockOverlay t={props.t} veil={0.86} />
      </Pressable>
    </Block>
  );
}

function MonthRow(props: {
  readonly month: PastMonth;
  readonly locale: Locale;
  readonly today: Date;
  readonly t: Translate;
  readonly onOpen: (monthStart: Date) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { month, t } = props;
  const title = monthName(month.monthStart, props.locale, props.today);
  const count = `${String(month.entryCount)} ${t(countedKey('feed.entry', month.entryCount, props.locale))}`;
  const shares = BAND.map((band) => ({ ...band, count: month.moodCounts[band.level - 1] ?? 0 })).filter(
    (band) => band.count > 0,
  );
  // The band is said in words too: colour is never the only carrier of meaning.
  const spoken = shares.map((band) => `${t(band.label)} ${String(band.count)}`).join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken === '' ? `${title}, ${count}` : `${title}, ${count}: ${spoken}`}
      onPress={() => {
        props.onOpen(month.monthStart);
      }}
      style={{ gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.palette.lineSoft }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
        <AppText variant="body" style={{ flexShrink: 1 }}>
          {title}
        </AppText>
        <AppText variant="body" color="inkSoft">
          {count}
        </AppText>
      </View>
      {shares.length === 0 ? null : (
        <View style={{ flexDirection: 'row', height: 8, gap: 2, borderRadius: 4, overflow: 'hidden' }}>
          {shares.map((band) => (
            <View key={band.level} style={{ flex: band.count, backgroundColor: theme.palette[band.tone] }} />
          ))}
        </View>
      )}
    </Pressable>
  );
}

/** The month's own name, capitalised; its year only when it is not this one. */
function monthName(start: Date, locale: Locale, today: Date): string {
  const name = start.toLocaleDateString(locale, { month: 'long' });
  const capitalised = `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`;

  // Joined by hand, as "Your months" does: with a year, Ukrainian puts the
  // month's name in the genitive and adds an abbreviation after the year.
  return start.getFullYear() === today.getFullYear() ? capitalised : `${capitalised} ${String(start.getFullYear())}`;
}

function rangeOf(week: WeekSummary, locale: Locale): string {
  const last = new Date(week.weekEnd.getTime());

  last.setDate(last.getDate() - 1);

  const short: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };

  return `${week.weekStart.toLocaleDateString(locale, short)} – ${last.toLocaleDateString(locale, short)}`;
}

function weekdayOf(date: Date, locale: Locale): string {
  return date.toLocaleDateString(locale, { weekday: 'short' });
}
