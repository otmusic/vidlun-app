import { useEffect, useId, useRef, useState } from 'react';
import { Animated, type GestureResponderEvent, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { DailyMood } from '@/application/use-cases/GetWeekSummary';
import type { Milestone } from '@/domain/entities/Milestone';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { MoodChartView } from '@/domain/ports/ISettings';
import { MOOD_SCORE_MAX, MOOD_SCORE_MIN } from '@/domain/value-objects/MoodScore';
import type { Locale, Translate, TranslationKey } from '@/i18n';
import { countedKey } from '@/i18n/plural';

import { useReduceMotion, useTheme } from '../theme/ThemeProvider';
import type { Palette } from '../theme/tokens';
import { AppText } from './AppText';
import { fullDayOf } from './dayWord';
import { shadesOf, toneFor } from './emotionTone';
import { Icon } from './Icon';
import {
  AXIS_WIDTH,
  BASELINE,
  PLOT_HEIGHT,
  dayAt,
  dayCentre,
  groundStops,
  groundUnder,
  labelLeft,
  layeredOpacity,
  levelOf,
  lineRuns,
  marksFor,
} from './moodChartShape';

const MOOD_LABELS: readonly TranslationKey[] = ['mood.1', 'mood.2', 'mood.3', 'mood.4', 'mood.5'];

/** Highest first, as the dots stand on the axis. */
const LEVELS: readonly number[] = [5, 4, 3, 2, 1];

/** The cross-fade between bars and line: a state change, so it fades (§7.5). */
const FADE_MS = 180;

const VIEWS: readonly MoodChartView[] = ['bars', 'line'];

/** How far the days not chosen fade while one is (owner's pick, 2026-12-15). */
const NOT_CHOSEN = 0.28;

/**
 * How strongly the ground under the line shows each mood's colour: a tint,
 * so the line and its dots stay what is read, and paler again under a dashed
 * bridge (owner's word, 2026-12-16). Colour goes grey on the dark ground
 * (§7.6), so it is a little stronger there.
 */
const GROUND_OPACITY = {
  light: { run: 0.2, bridge: 0.08 },
  dark: { run: 0.26, bridge: 0.1 },
} as const;

/** The room over the plot the chosen day's label stands in. */
const LABEL_BAND = 34;

/** How far a finger moves sideways before a touch is a drag along the days rather than a tap. */
const DRAG_START = 6;

/**
 * A period's mood as bars or as a line, on one axis of the five mood colours:
 * the week's seven days (owner's word, 2026-12-14) and the month's thirty-odd
 * (owner's pick, 2026-12-15, variant A). Both views share the plot, so
 * switching moves nothing but the marks. A period without entries keeps the
 * card and says so inside it, with a way to say something now when the week
 * is this one.
 *
 * A touch on the plot, or a finger drawn along it, chooses a day (the
 * owner's question was zooming in; on thirty bars a few points wide a
 * finger cannot aim, so the whole plot is the target instead). The day's
 * mood stands over it and its entries under the chart: one opens itself,
 * several open the journal on that day. The same day touched again lets go.
 */
export function MoodDaysChart(props: {
  readonly days: readonly DailyMood[];
  /** The period's entries, oldest first, for the chosen day's row. */
  readonly entries: readonly MoodEntry[];
  readonly milestones: readonly Milestone[];
  /** Under each day, or null for a day not named: the month names every seventh. */
  readonly dayLabels: readonly (string | null)[];
  readonly locale: Locale;
  readonly t: Translate;
  readonly view: MoodChartView;
  readonly onView: (view: MoodChartView) => void;
  /** The five mood words under the chart; the month goes without them (owner's word, 2026-12-15). */
  readonly legend: boolean;
  /** What the card says when the period has no entries. */
  readonly quietLine: string;
  /** Null for a past period: nothing can be said into it any more. */
  readonly onRecord: (() => void) | null;
  /** False keeps an entry's words off the chosen day's row: without a subscription they are under the lock. */
  readonly readsWords: boolean;
  readonly onOpenEntry: (entry: MoodEntry) => void;
  /** The journal on one day's entries, under that day's name. */
  readonly onOpenDay: (label: string, entryIds: readonly string[]) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { t, days } = props;
  const empty = props.entries.length === 0;
  const moods = days.map((day) => day.averageMood);
  const marked = days.map((day) => props.milestones.find((milestone) => milestone.marks(day.date)) ?? null);
  const [width, setWidth] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  // Where a touch began, and whether it has become a drag along the days.
  const touch = useRef<{ readonly startX: number; dragging: boolean } | null>(null);
  const firstDay = days[0]?.date.getTime() ?? 0;
  const dayNames = days.map((day) => spokenDay(day.date, props.locale));

  // Another week or month on screen starts with nothing chosen.
  useEffect(() => {
    setChosen(null);
  }, [firstDay, days.length]);

  const chosenDay = chosen === null ? null : (days[chosen] ?? null);

  const pick = (event: GestureResponderEvent): number => dayAt(event.nativeEvent.locationX, days.length, width);

  return (
    <View
      style={{
        backgroundColor: theme.palette.paper,
        borderWidth: 1,
        borderColor: theme.palette.line,
        borderRadius: theme.radii.card,
        paddingTop: 16,
        paddingHorizontal: 20,
        paddingBottom: 20,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <AppText variant="display" style={{ flex: 1, fontSize: 18, lineHeight: 23, letterSpacing: -0.3 }}>
          {t('stats.moodByDay')}
        </AppText>
        <ViewToggle view={props.view} enabled={!empty} t={t} onView={props.onView} />
      </View>

      {marked.some((milestone) => milestone !== null) && chosen === null ? (
        /* The drawing's milestone: a label above the day and a hairline down through it. */
        <View style={{ flexDirection: 'row', paddingLeft: AXIS_WIDTH, marginBottom: -6 }}>
          {marked.map((milestone, at) => (
            <AppText
              key={at}
              variant="secondary"
              align="center"
              style={{ flex: 1, fontSize: 11, lineHeight: 13, fontWeight: '500' }}
            >
              {milestone?.label ?? ''}
            </AppText>
          ))}
        </View>
      ) : null}

      {chosenDay === null || chosen === null || width === 0 ? null : (
        <ChosenLabel
          day={chosenDay}
          centre={dayCentre(chosen, days.length, width)}
          width={width}
          locale={props.locale}
          t={t}
        />
      )}

      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={empty ? props.quietLine : summaryOf(moods, dayNames, t)}
        accessibilityHint={empty ? undefined : t('stats.chooseDayHint')}
        accessibilityValue={chosenDay === null ? undefined : { text: describeDay(chosenDay, props.locale, t) }}
        accessibilityActions={empty ? undefined : [{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;

          setChosen((current) => Math.min(days.length - 1, Math.max(0, (current ?? (step > 0 ? -1 : days.length)) + step)));
        }}
        onLayout={(event) => {
          setWidth(event.nativeEvent.layout.width);
        }}
        onStartShouldSetResponder={() => !empty && width > 0}
        // Nothing is chosen until the touch is a tap or a drag along the days,
        // so a scroll that starts on the chart chooses nothing.
        onResponderGrant={(event) => {
          touch.current = { startX: event.nativeEvent.pageX, dragging: false };
        }}
        onResponderMove={(event) => {
          const current = touch.current;

          if (current === null) {
            return;
          }

          if (!current.dragging && Math.abs(event.nativeEvent.pageX - current.startX) > DRAG_START) {
            current.dragging = true;
          }

          if (current.dragging) {
            setChosen(pick(event));
          }
        }}
        onResponderRelease={(event) => {
          // A tap chooses its day, or lets go of the one already chosen.
          if (touch.current !== null && !touch.current.dragging) {
            const at = pick(event);

            setChosen((current) => (current === at ? null : at));
          }

          touch.current = null;
        }}
        onResponderTerminate={() => {
          touch.current = null;
        }}
        onResponderTerminationRequest={() => touch.current?.dragging !== true}
        // At least the plot's height, and taller when a large text size makes
        // the quiet note longer than the plot, so it never spills over the
        // day names under it.
        style={{ minHeight: PLOT_HEIGHT }}
      >
        {width === 0 ? null : (
          <Plot
            moods={moods}
            marked={marked.map((milestone) => milestone !== null)}
            width={width}
            view={props.view}
            faded={empty}
            chosen={chosen}
          />
        )}
        {empty ? <Quiet line={props.quietLine} onRecord={props.onRecord} t={t} /> : null}
      </View>

      <DayLabels labels={props.dayLabels} width={width} />

      {chosenDay === null ? null : (
        <ChosenRow
          day={chosenDay}
          entries={entriesOn(chosenDay.date, props.entries)}
          readsWords={props.readsWords}
          locale={props.locale}
          t={t}
          onOpenEntry={props.onOpenEntry}
          onOpenDay={props.onOpenDay}
        />
      )}

      {empty || !props.legend ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
          {LEVELS.map((level) => (
            <View key={level} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: theme.palette[toneFor(level)],
                }}
              />
              <AppText variant="secondary" color="inkSoft" style={{ fontSize: 13, lineHeight: 18 }}>
                {t(MOOD_LABELS[level - 1] ?? 'mood.3')}
              </AppText>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * The axis and the grid under both views, and the two views over them, one
 * faded out. Each is its own layer so the fade runs on the native side.
 */
function Plot(props: {
  readonly moods: readonly (number | null)[];
  readonly marked: readonly boolean[];
  readonly width: number;
  readonly view: MoodChartView;
  readonly faded: boolean;
  readonly chosen: number | null;
}): React.JSX.Element {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const { width, moods, chosen } = props;
  const days = moods.length;
  const marks = marksFor(days, width);
  const centre = (at: number): number => dayCentre(at, days, width);
  const { runs, bridges } = lineRuns(moods);
  const groundId = `ground${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const groundOpacity = theme.isDark ? GROUND_OPACITY.dark : GROUND_OPACITY.light;
  const pointOf = (at: number): readonly [number, number] => [centre(at), levelOf(moods[at] ?? 3)];
  const ground = groundUnder(moods.flatMap((mood, at) => (mood === null ? [] : [pointOf(at)])));
  const opacityOf = (at: number): number => (chosen === null || chosen === at ? 1 : NOT_CHOSEN);
  const chosenMood = chosen === null ? null : (moods[chosen] ?? null);
  /* 0 shows the bars and 1 the line. */
  const shown = useRef(new Animated.Value(props.view === 'line' ? 1 : 0)).current;

  useEffect(() => {
    const target = props.view === 'line' ? 1 : 0;

    if (reduceMotion) {
      shown.setValue(target);

      return undefined;
    }

    const fade = Animated.timing(shown, { toValue: target, duration: FADE_MS, useNativeDriver: true });

    fade.start();

    return () => {
      fade.stop();
    };
  }, [props.view, reduceMotion, shown]);

  const layer = { position: 'absolute', left: 0, top: 0 } as const;

  return (
    <>
      <Svg width={width} height={PLOT_HEIGHT} style={layer} pointerEvents="none">
        {LEVELS.map((level) => (
          <Line
            key={`grid${String(level)}`}
            x1={AXIS_WIDTH}
            x2={width}
            y1={levelOf(level)}
            y2={levelOf(level)}
            stroke={theme.palette.range}
            strokeWidth={1}
          />
        ))}
        <G opacity={props.faded ? 0.35 : 1}>
          {LEVELS.map((level) => (
            <Circle
              key={`axis${String(level)}`}
              cx={7}
              cy={levelOf(level)}
              r={5}
              fill={theme.palette[toneFor(level)]}
            />
          ))}
        </G>
        {props.marked.map((isMarked, at) =>
          isMarked && chosen === null ? (
            <Line
              key={`mark${String(at)}`}
              x1={centre(at)}
              x2={centre(at)}
              y1={0}
              y2={BASELINE + 6}
              stroke={theme.palette.ink}
              strokeOpacity={0.6}
              strokeWidth={1}
            />
          ) : null,
        )}
        {moods.map((mood, at) =>
          mood === null ? (
            <Circle
              key={`none${String(at)}`}
              cx={centre(at)}
              cy={BASELINE - 3}
              r={marks.emptyDot}
              fill={theme.palette.line}
            />
          ) : null,
        )}
        {chosen === null ? null : (
          /* A dotted rule from the label down to the chosen day's mark. */
          <Line
            x1={centre(chosen)}
            x2={centre(chosen)}
            y1={0}
            y2={(chosenMood === null ? BASELINE : levelOf(chosenMood)) - 4}
            stroke={theme.palette.ink}
            strokeOpacity={0.35}
            strokeWidth={1}
            strokeDasharray="2 3"
          />
        )}
      </Svg>

      <Animated.View
        pointerEvents="none"
        style={[layer, { opacity: shown.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
      >
        <Svg width={width} height={PLOT_HEIGHT}>
          {moods.map((mood, at) =>
            mood === null ? null : (
              <Rect
                key={`bar${String(at)}`}
                x={centre(at) - marks.bar / 2}
                y={levelOf(mood)}
                width={marks.bar}
                height={BASELINE - levelOf(mood)}
                rx={marks.barRadius}
                fill={theme.palette[toneFor(mood)]}
                opacity={opacityOf(at)}
              />
            ),
          )}
        </Svg>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[layer, { opacity: shown }]}>
        <Svg width={width} height={PLOT_HEIGHT}>
          <Defs>
            {groundGradient(`${groundId}bridge`, groundOpacity.bridge, theme.palette)}
            {groundGradient(
              `${groundId}run`,
              layeredOpacity(groundOpacity.run, groundOpacity.bridge),
              theme.palette,
            )}
          </Defs>
          <G opacity={chosen === null ? 1 : 0.5}>
            {/*
              The ground under the line, each height in its mood's colour
              (owner's word, 2026-12-16, after another app's chart): pale
              from the first day to the last, and full under the solid runs.
            */}
            {ground === '' ? null : <Path d={ground} fill={`url(#${groundId}bridge)`} />}
            {runs.map((run) =>
              run.length < 2 ? null : (
                <Path
                  key={`ground${String(run[0])}`}
                  d={groundUnder(run.map(pointOf))}
                  fill={`url(#${groundId}run)`}
                />
              ),
            )}
            {runs.map((run) =>
              run.length < 2 ? null : (
                <Path
                  key={`run${String(run[0])}`}
                  d={run
                    .map(
                      (at, step) => `${step === 0 ? 'M' : 'L'}${String(centre(at))} ${String(levelOf(moods[at] ?? 3))}`,
                    )
                    .join(' ')}
                  fill="none"
                  stroke={theme.palette.lineStrong}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              ),
            )}
            {bridges.map(([from, to]) => (
              <Line
                key={`bridge${String(from)}`}
                x1={centre(from)}
                y1={levelOf(moods[from] ?? 3)}
                x2={centre(to)}
                y2={levelOf(moods[to] ?? 3)}
                stroke={theme.palette.lineStrong}
                strokeWidth={2}
                strokeDasharray="3 5"
              />
            ))}
          </G>
          {moods.map((mood, at) =>
            mood === null ? null : (
              <Circle
                key={`dot${String(at)}`}
                cx={centre(at)}
                cy={levelOf(mood)}
                r={chosen === at ? marks.dot + 2 : marks.dot}
                fill={theme.palette[toneFor(mood)]}
                stroke={theme.palette.paper}
                strokeWidth={marks.dotRing}
                opacity={opacityOf(at)}
              />
            ),
          )}
        </Svg>
      </Animated.View>
    </>
  );
}

/**
 * The moods' colours top to bottom at one opacity, so the ground at any
 * height is the colour of the mood that height means.
 */
function groundGradient(id: string, opacity: number, palette: Palette): React.JSX.Element {
  return (
    <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={levelOf(MOOD_SCORE_MAX)} x2={0} y2={BASELINE}>
      {groundStops(LEVELS).map((stop) => (
        <Stop key={stop.mood} offset={stop.offset} stopColor={palette[toneFor(stop.mood)]} stopOpacity={opacity} />
      ))}
    </LinearGradient>
  );
}

/**
 * The chosen day's date and mood over the plot, the mood's word in its own
 * ink on its own ground (§7.1), kept inside the card at either end.
 */
function ChosenLabel(props: {
  readonly day: DailyMood;
  readonly centre: number;
  readonly width: number;
  readonly locale: Locale;
  readonly t: Translate;
}): React.JSX.Element {
  const theme = useTheme();
  const [labelWidth, setLabelWidth] = useState(0);
  const mood = props.day.averageMood;
  const shades = mood === null ? null : shadesOf(toneFor(mood));
  const date = props.day.date.toLocaleDateString(props.locale, { day: 'numeric', month: 'long' });

  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ height: LABEL_BAND, marginBottom: -12 }}>
      <View
        onLayout={(event) => {
          setLabelWidth(event.nativeEvent.layout.width);
        }}
        style={{
          position: 'absolute',
          top: 0,
          left: labelLeft(props.centre, labelWidth, props.width),
          opacity: labelWidth === 0 ? 0 : 1,
          borderRadius: theme.radii.pill,
          paddingHorizontal: 11,
          paddingVertical: 5,
          backgroundColor: shades === null ? theme.palette.range : theme.palette[shades.soft],
        }}
      >
        <AppText
          variant="secondary"
          color={shades === null ? 'inkSoft' : 'ink'}
          maxScale={1.2}
          style={{ fontSize: 13, lineHeight: 18 }}
          numberOfLines={1}
        >
          {`${date} · `}
          {shades === null || mood === null ? (
            props.day.entryCount === 0 ? (
              props.t('stats.dayNoEntries')
            ) : (
              entryCountOf(props.day.entryCount, props.locale, props.t)
            )
          ) : (
            <AppText
              variant="secondary"
              color={shades.ink}
              maxScale={1.2}
              style={{ fontSize: 13, lineHeight: 18, fontWeight: '500' }}
            >
              {props.t(MOOD_LABELS[Math.round(mood) - 1] ?? 'mood.3')}
            </AppText>
          )}
        </AppText>
      </View>
    </View>
  );
}

/**
 * The chosen day's entries under the chart: one opens itself, its words
 * showing when they read; several, or one under the lock, open the journal
 * on that day. A day without entries has no row.
 */
function ChosenRow(props: {
  readonly day: DailyMood;
  readonly entries: readonly MoodEntry[];
  readonly readsWords: boolean;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpenEntry: (entry: MoodEntry) => void;
  readonly onOpenDay: (label: string, entryIds: readonly string[]) => void;
}): React.JSX.Element | null {
  const theme = useTheme();
  const { entries, t } = props;
  const only = entries.length === 1 ? (entries[0] ?? null) : null;
  const words = only !== null && props.readsWords && only.cleanTranscript.trim().length > 0 ? only.cleanTranscript : null;

  if (entries.length === 0) {
    return null;
  }

  const when = fullDayOf(props.day.date, props.locale);
  const count = entryCountOf(entries.length, props.locale, t);
  const shown = words ?? count;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${when}: ${shown}`}
      accessibilityHint={t(words === null ? 'stats.dayOpensJournal' : 'monthVoice.openEntry')}
      onPress={() => {
        if (words !== null && only !== null) {
          props.onOpenEntry(only);

          return;
        }

        props.onOpenDay(
          props.day.date.toLocaleDateString(props.locale, { day: 'numeric', month: 'long' }),
          entries.map((entry) => entry.id),
        );
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 44,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.palette.lineSoft,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <AppText variant="secondary" color="inkSoft" style={{ fontSize: 13, lineHeight: 18 }}>
          {when}
        </AppText>
        <AppText variant="body" numberOfLines={2}>
          {shown}
        </AppText>
      </View>
      <Icon name="chevron-right" size={18} color="inkFaint" />
    </Pressable>
  );
}

/**
 * The names under the days: every day's in a week, in columns; the month's
 * every seventh, each centred on its day. A hidden line holds the row's
 * height, so a large text size still has room.
 */
function DayLabels(props: { readonly labels: readonly (string | null)[]; readonly width: number }): React.JSX.Element {
  const days = props.labels.length;

  if (props.labels.every((label) => label !== null)) {
    return (
      <View style={{ flexDirection: 'row', paddingLeft: AXIS_WIDTH, marginTop: -4 }}>
        {props.labels.map((label, at) => (
          <AppText key={at} variant="caption" color="inkFaint" align="center" style={{ flex: 1 }}>
            {label}
          </AppText>
        ))}
      </View>
    );
  }

  const SLOT = 40;

  return (
    <View style={{ marginTop: -4 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <AppText variant="caption" style={{ opacity: 0 }}>
        0
      </AppText>
      {props.width === 0
        ? null
        : props.labels.map((label, at) =>
            label === null ? null : (
              <AppText
                key={at}
                variant="caption"
                color="inkFaint"
                align="center"
                numberOfLines={1}
                style={{ position: 'absolute', top: 0, width: SLOT, left: dayCentre(at, days, props.width) - SLOT / 2 }}
              >
                {label}
              </AppText>
            ),
          )}
    </View>
  );
}

/** Two buttons, bars and line; greyed in place rather than gone when there is nothing to draw. */
function ViewToggle(props: {
  readonly view: MoodChartView;
  readonly enabled: boolean;
  readonly t: Translate;
  readonly onView: (view: MoodChartView) => void;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 2,
        padding: 2,
        borderRadius: theme.radii.pill,
        backgroundColor: theme.palette.range,
        opacity: props.enabled ? 1 : 0.45,
      }}
    >
      {VIEWS.map((option) => {
        const selected = option === props.view;
        const ink = selected ? theme.palette.ink : theme.palette.inkSoft;

        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={props.t(option === 'bars' ? 'stats.chartBars' : 'stats.chartLine')}
            accessibilityState={{ selected, disabled: !props.enabled }}
            disabled={!props.enabled}
            hitSlop={4}
            onPress={() => {
              props.onView(option);
            }}
            style={{
              width: 48,
              height: 40,
              borderRadius: theme.radii.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? theme.palette.paper : 'transparent',
              shadowColor: theme.palette.solid,
              shadowOpacity: selected ? 0.12 : 0,
              shadowRadius: 2,
              shadowOffset: { width: 0, height: 1 },
            }}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d={option === 'bars' ? 'M5 20v-7M10 20V6M15 20v-9M20 20V9' : 'M3 17l5-6 5 3 8-9'}
                stroke={ink}
                strokeWidth={1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The quiet period, said over the empty plot, with a way to speak when it is
 * this week. It sits in the flow over the plot's absolute layers, so the plot
 * grows with it.
 */
function Quiet(props: {
  readonly line: string;
  readonly onRecord: (() => void) | null;
  readonly t: Translate;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <View style={{ paddingLeft: AXIS_WIDTH, paddingTop: 18, alignItems: 'center' }}>
      <View
        style={{
          backgroundColor: theme.palette.paper,
          borderRadius: 14,
          paddingHorizontal: 14,
          paddingTop: 8,
          paddingBottom: props.onRecord === null ? 8 : 0,
          alignItems: 'center',
        }}
      >
        <AppText variant="body" color="inkSoft" align="center">
          {props.line}
        </AppText>
        {props.onRecord === null ? null : (
          <Pressable
            accessibilityRole="button"
            onPress={props.onRecord}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <AppText variant="label" color="accentInk" align="center">
              {`${props.t('stats.recordNow')} ›`}
            </AppText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** The entries written on the given day. */
function entriesOn(date: Date, entries: readonly MoodEntry[]): readonly MoodEntry[] {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

  return entries.filter((entry) => entry.createdAt >= date && entry.createdAt < next);
}

/** A day as a screen reader says it: its date in full. */
function spokenDay(date: Date, locale: Locale): string {
  return date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** The chosen day for a screen reader: its date, and its mood or that nothing was said. */
function describeDay(day: DailyMood, locale: Locale, t: Translate): string {
  const date = spokenDay(day.date, locale);

  if (day.averageMood === null) {
    return `${date}: ${day.entryCount === 0 ? t('stats.dayNoEntries') : entryCountOf(day.entryCount, locale, t)}`;
  }

  return `${date}: ${t(MOOD_LABELS[nearestMood(day.averageMood) - 1] ?? 'mood.3')}`;
}

/** What a screen reader says for the plot: each day and its mood word. */
function summaryOf(moods: readonly (number | null)[], dayNames: readonly string[], t: Translate): string {
  return moods
    .map((mood, at) => {
      const day = dayNames[at] ?? '';

      if (mood === null) {
        return `${day}: ${t('stats.dayNoEntries')}`;
      }

      return `${day}: ${t(MOOD_LABELS[nearestMood(mood) - 1] ?? 'mood.3')}`;
    })
    .join(', ');
}

function nearestMood(mood: number): number {
  return Math.min(MOOD_SCORE_MAX, Math.max(MOOD_SCORE_MIN, Math.round(mood)));
}

/** "2 entries", with the word agreeing with the number. */
function entryCountOf(count: number, locale: Locale, t: Translate): string {
  return `${String(count)} ${t(countedKey('feed.entry', count, locale))}`;
}
