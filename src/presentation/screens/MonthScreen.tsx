import { Pressable, ScrollView, View, type ViewStyle } from 'react-native';

import type { PlayableMonth } from '@/application/use-cases/ComposeMonthVoice';
import type { MonthMood } from '@/application/use-cases/GetMonthMood';
import type { MonthSummary } from '@/application/use-cases/GetMonthSummary';
import type { Theme } from '@/application/use-cases/GetWeekThemes';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { MonthVoice, MonthVoiceMode } from '@/domain/entities/MonthVoice';
import type { MoodChartView } from '@/domain/ports/ISettings';
import type { Locale, Translate, TranslationKey } from '@/i18n';
import { countedKey } from '@/i18n/plural';

import { AppText } from '../components/AppText';
import { shadesOf, toneFor } from '../components/emotionTone';
import { Icon } from '../components/Icon';
import { MoodDaysChart } from '../components/MoodDaysChart';
import { namedDaysOfMonth } from '../components/moodChartShape';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { MonthVoicePlayer } from '../components/MonthVoicePlayer';
import { isOneWord } from '../components/moodWords';
import { RoundBack } from '../components/RoundBack';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';

/**
 * A month written back: the one just ended behind home's card, any earlier
 * one from the list of past months (owner's word, 2026-10-06). The card's own
 * two lines, then the prose. Only someone who can read it is brought here;
 * everyone else is taken to the plans.
 *
 * Under the prose, the month's mood day by day with the mood given most
 * and the topic most talked about (owner's pick, 2026-12-15, variant A on
 * the Vidlun 1.11 canvas), then the month heard in its own voice (owner's
 * word, 2026-11-23), when any of its entries kept a voice.
 */
export function MonthScreen(props: {
  /** Null for the moment its shape is read. */
  readonly month: MonthSummary | null;
  readonly locale: Locale;
  /** Today, so a month from another year says which year. */
  readonly today: Date;
  readonly t: Translate;
  /** The month's voice, or null while it is gathered and when there is none to hear. */
  readonly voice: MonthVoice | null;
  readonly composeVoice: (voice: MonthVoice, mode: MonthVoiceMode) => Promise<PlayableMonth | null>;
  /** The month's chart and tiles, or null while they are read. */
  readonly mood: MonthMood | null;
  /** Bars or a line, the same choice as the week's chart. */
  readonly chartView: MoodChartView;
  readonly onChartView: (view: MoodChartView) => void;
  readonly onOpenEntry: (entry: MoodEntry) => void;
  /** The journal on one day's entries, from a day chosen on the chart. */
  readonly onOpenDay: (label: string, entryIds: readonly string[]) => void;
  /** The topic's page over this month, from the topic of the month. */
  readonly onOpenTopic: (tag: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.palette.canvas }}
      contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: TAB_BAR_ROOM, gap: 26 }}
    >
      <RoundBack t={props.t} onPress={props.onBack} />
      {props.month === null ? null : (
        <MonthPanel month={props.month} locale={props.locale} today={props.today} t={props.t} />
      )}
      {props.mood === null || props.mood.entries.length === 0 ? null : (
        <View style={{ gap: 14 }}>
          <MoodDaysChart
            days={props.mood.days}
            entries={props.mood.entries}
            milestones={[]}
            dayLabels={dayNumbers(props.mood.days.length)}
            locale={props.locale}
            t={props.t}
            view={props.chartView}
            onView={props.onChartView}
            legend={false}
            quietLine=""
            onRecord={null}
            // Only someone who can read the month is ever brought here.
            readsWords
            onOpenEntry={props.onOpenEntry}
            onOpenDay={props.onOpenDay}
          />
          <MonthTiles mood={props.mood} locale={props.locale} t={props.t} onOpenTopic={props.onOpenTopic} />
        </View>
      )}
      {props.month === null || props.voice === null ? null : (
        <MonthVoicePlayer
          voice={props.voice}
          locale={props.locale}
          t={props.t}
          title={props.t('home.monthKicker', {
            month: monthNameOf(props.month.monthStart, props.locale, props.today),
          })}
          compose={props.composeVoice}
          onOpenEntry={props.onOpenEntry}
        />
      )}
    </ScrollView>
  );
}

/**
 * The month in the dark clothes it wore on the statistics screen, opening as
 * home's card does: the month's kicker over home's lead, in the same measures.
 * The text, or the writing ghosts while it is being written.
 */
function MonthPanel(props: {
  readonly month: MonthSummary;
  readonly locale: Locale;
  readonly today: Date;
  readonly t: Translate;
}): React.JSX.Element {
  const theme = useTheme();
  const monthName = monthNameOf(props.month.monthStart, props.locale, props.today);
  const paragraphs = (props.month.narrative ?? '')
    .split('\n')
    .filter((line) => line.trim().length > 0);

  return (
    <View
      style={{
        borderRadius: 22,
        backgroundColor: theme.palette.panel,
        paddingVertical: 20,
        paddingHorizontal: 22,
        gap: 10,
      }}
    >
      <AppText variant="caption" style={{ color: theme.palette.onPanel, opacity: 0.6 }}>
        {props.t('home.monthKicker', { month: monthName })}
      </AppText>
      <AppText variant="kicker" style={{ color: theme.palette.onPanel, fontSize: 21 }}>
        {props.t('home.monthLead')}
      </AppText>
      {props.month.narrative === null ? (
        <View style={{ gap: 9 }}>
          <AppText variant="body" style={{ color: theme.palette.onPanel, opacity: 0.65 }}>
            {props.t('stats.proseWriting')}
          </AppText>
          {/* Ghost lines where the paragraphs will land, so the panel does not jump when they do. */}
          {(['100%', '86%', '62%'] as const).map((width) => (
            <View
              key={width}
              style={{
                height: 15,
                width,
                borderRadius: 7,
                backgroundColor: 'rgba(255,255,255,0.10)',
              }}
            />
          ))}
        </View>
      ) : (
        paragraphs.map((paragraph) => (
          <AppText key={paragraph} variant="quote" style={{ color: theme.palette.onPanel }}>
            {paragraph}
          </AppText>
        ))
      )}
    </View>
  );
}

/** The month's name, with its year when it is not this year's. */
function monthNameOf(start: Date, locale: Locale, today: Date): string {
  const name = start.toLocaleDateString(locale, { month: 'long' });

  return start.getFullYear() === today.getFullYear() ? name : `${name} ${start.getFullYear()}`;
}

const MOOD_WORDS: readonly TranslationKey[] = ['mood.1', 'mood.2', 'mood.3', 'mood.4', 'mood.5'];

/** The 1st and every seventh day after it, by number; the rest go unnamed. */
function dayNumbers(days: number): readonly (string | null)[] {
  const named = new Set(namedDaysOfMonth(days));

  return Array.from({ length: days }, (_unused, at) => (named.has(at) ? String(at + 1) : null));
}

/**
 * The mood given most often and the topic most talked about, side by side,
 * and one under the other when the text is large. Either is left out when
 * the month has nothing to fill it: no entry with a mood, or none with a topic.
 */
function MonthTiles(props: {
  readonly mood: MonthMood;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpenTopic: (tag: string) => void;
}): React.JSX.Element | null {
  const { mood, t } = props;
  const hasMood = mood.topMoods.length > 0;

  if (!hasMood && mood.topTopic === null) {
    return null;
  }

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {hasMood ? <TopMoodTile mood={mood} locale={props.locale} t={t} /> : null}
      {mood.topTopic === null ? null : (
        <TopTopicTile topic={mood.topTopic} locale={props.locale} t={t} onOpen={props.onOpenTopic} />
      )}
    </View>
  );
}

/** A tile's frame: paper with a hairline, the caption at the top and the value at the bottom. */
function tileStyle(line: string, paper: string): ViewStyle {
  return {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 140,
    minWidth: 140,
    backgroundColor: paper,
    borderWidth: 1,
    borderColor: line,
    borderRadius: 18,
    paddingTop: 14,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 6,
  };
}

/** The tile's value: a figure in the headline face, as every figure is (§7.2). */
const VALUE_STYLE = { fontSize: 18, lineHeight: 23, letterSpacing: -0.3 } as const;

function TopMoodTile(props: { readonly mood: MonthMood; readonly locale: Locale; readonly t: Translate }): React.JSX.Element {
  const theme = useTheme();
  const { mood, t } = props;
  const words = mood.topMoods.map((level) => t(MOOD_WORDS[level - 1] ?? 'mood.3'));
  const share = t(countedKey('month.moodOf', mood.moodCount, props.locale), {
    k: mood.topMoodCount,
    n: mood.moodCount,
  });
  const and = t('month.andWord');

  return (
    <View
      accessible
      accessibilityLabel={`${t('month.topMood')}: ${joinWords(words, and)}, ${share}`}
      style={tileStyle(theme.palette.line, theme.palette.paper)}
    >
      <AppText variant="secondary" color="inkSoft">
        {t('month.topMood')}
      </AppText>
      <View style={{ flex: 1 }} />
      {/* A tie names every mood in it, each in its own ink (§7.1). */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 2 }}>
        {mood.topMoods.map((level, at) => (
          <View key={level} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
            {at === 0 ? null : (
              <AppText variant="secondary" color="inkSoft">
                {and}
              </AppText>
            )}
            <View
              style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: theme.palette[toneFor(level)] }}
            />
            <AppText
              variant="display"
              color={shadesOf(toneFor(level)).ink}
              // iOS shrinks the letters and not the line: with a height of its own, small letters
              // sit at the foot of a tall line, below their dot.
              style={[VALUE_STYLE, { flexShrink: 1 }, isOneWord(words[at] ?? '') ? { lineHeight: undefined } : null]}
              numberOfLines={isOneWord(words[at] ?? '') ? 1 : 2}
              shrinkTo={0.5}
            >
              {words[at]}
            </AppText>
          </View>
        ))}
      </View>
      <AppText variant="secondary" color="inkSoft">
        {share}
      </AppText>
    </View>
  );
}

function TopTopicTile(props: {
  readonly topic: Theme;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpen: (tag: string) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { topic, t } = props;
  const count = t(countedKey('topics.inEntries', topic.entryCount, props.locale), { n: topic.entryCount });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('month.topTopic')}: ${topic.tag}, ${count}`}
      accessibilityHint={t('topics.openHint')}
      onPress={() => {
        props.onOpen(topic.tag);
      }}
      style={({ pressed }) => ({ ...tileStyle(theme.palette.line, theme.palette.paper), opacity: pressed ? 0.6 : 1 })}
    >
      <AppText variant="secondary" color="inkSoft">
        {t('month.topTopic')}
      </AppText>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <AppText variant="display" style={[VALUE_STYLE, { flexShrink: 1 }]}>
          {topic.tag}
        </AppText>
        <Icon name="chevron-right" size={18} color="inkFaint" />
      </View>
      <AppText variant="secondary" color="inkSoft">
        {count}
      </AppText>
    </Pressable>
  );
}

/** "Good and Steady", or "Good, Steady and Low" for a wider tie. */
function joinWords(words: readonly string[], and: string): string {
  if (words.length < 2) {
    return words[0] ?? '';
  }

  return `${words.slice(0, -1).join(', ')} ${and} ${words[words.length - 1] ?? ''}`;
}
