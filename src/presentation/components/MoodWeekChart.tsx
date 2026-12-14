import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import type { WeekSummary } from '@/application/use-cases/GetWeekSummary';
import type { Milestone } from '@/domain/entities/Milestone';
import type { MoodChartView } from '@/domain/ports/ISettings';
import { MOOD_SCORE_MAX, MOOD_SCORE_MIN } from '@/domain/value-objects/MoodScore';
import type { Translate, TranslationKey } from '@/i18n';

import { useReduceMotion, useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { toneFor } from './emotionTone';
import { AXIS_WIDTH, BASELINE, PLOT_HEIGHT, dayCentre, levelOf, lineRuns } from './moodChartShape';

const MOOD_LABELS: readonly TranslationKey[] = ['mood.1', 'mood.2', 'mood.3', 'mood.4', 'mood.5'];

/** Highest first, as the dots stand on the axis. */
const LEVELS: readonly number[] = [5, 4, 3, 2, 1];

/** A bar never grows past this, however wide the phone. */
const BAR_MAX_WIDTH = 26;

/** The cross-fade between bars and line: a state change, so it fades (§7.5). */
const FADE_MS = 180;

const VIEWS: readonly MoodChartView[] = ['bars', 'line'];

/**
 * The week's mood as bars or as a line, on one axis of the five mood colours
 * (owner's word, 2026-12-14). Both views share the plot, so switching moves
 * nothing but the marks. A week without entries keeps the card and says so
 * inside it, with a way to say something now when the week is this one.
 */
export function MoodWeekChart(props: {
  readonly week: WeekSummary;
  readonly milestones: readonly Milestone[];
  /** Short weekday names, Monday first, one per day of the week. */
  readonly dayLabels: readonly string[];
  readonly t: Translate;
  readonly view: MoodChartView;
  readonly onView: (view: MoodChartView) => void;
  /** What the card says when the week has no entries. */
  readonly quietLine: string;
  /** Null for a past week: nothing can be said into it any more. */
  readonly onRecord: (() => void) | null;
}): React.JSX.Element {
  const theme = useTheme();
  const { t } = props;
  const empty = props.week.entryCount === 0;
  const moods = props.week.days.map((day) => day.averageMood);
  const marked = props.week.days.map(
    (day) => props.milestones.find((milestone) => milestone.marks(day.date)) ?? null,
  );
  const [width, setWidth] = useState(0);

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

      {marked.some((milestone) => milestone !== null) ? (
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

      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={empty ? props.quietLine : summaryOf(moods, props.dayLabels, t)}
        onLayout={(event) => {
          setWidth(event.nativeEvent.layout.width);
        }}
        // At least the plot's height, and taller when a large text size makes
        // the quiet week's note longer than the plot, so it never spills over
        // the day names under it.
        style={{ minHeight: PLOT_HEIGHT }}
      >
        {width === 0 ? null : (
          <Plot
            moods={moods}
            marked={marked.map((milestone) => milestone !== null)}
            width={width}
            view={props.view}
            faded={empty}
          />
        )}
        {empty ? <Quiet line={props.quietLine} onRecord={props.onRecord} t={t} /> : null}
      </View>

      <View style={{ flexDirection: 'row', paddingLeft: AXIS_WIDTH, marginTop: -4 }}>
        {props.dayLabels.map((label, at) => (
          <AppText key={at} variant="caption" color="inkFaint" align="center" style={{ flex: 1 }}>
            {label}
          </AppText>
        ))}
      </View>

      {empty ? null : (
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
}): React.JSX.Element {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const { width, moods } = props;
  const days = moods.length;
  const column = (width - AXIS_WIDTH) / days;
  const bar = Math.min(BAR_MAX_WIDTH, column - 12);
  const centre = (at: number): number => dayCentre(at, days, width);
  const { runs, bridges } = lineRuns(moods);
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
      <Svg width={width} height={PLOT_HEIGHT} style={layer}>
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
          isMarked ? (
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
            <Circle key={`none${String(at)}`} cx={centre(at)} cy={BASELINE - 3} r={2.5} fill={theme.palette.line} />
          ) : null,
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
                x={centre(at) - bar / 2}
                y={levelOf(mood)}
                width={bar}
                height={BASELINE - levelOf(mood)}
                rx={7}
                fill={theme.palette[toneFor(mood)]}
              />
            ),
          )}
        </Svg>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[layer, { opacity: shown }]}>
        <Svg width={width} height={PLOT_HEIGHT}>
          {runs.map((run) =>
            run.length < 2 ? null : (
              <Path
                key={`run${String(run[0])}`}
                d={run
                  .map((at, step) => `${step === 0 ? 'M' : 'L'}${String(centre(at))} ${String(levelOf(moods[at] ?? 3))}`)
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
          {moods.map((mood, at) =>
            mood === null ? null : (
              <Circle
                key={`dot${String(at)}`}
                cx={centre(at)}
                cy={levelOf(mood)}
                r={7}
                fill={theme.palette[toneFor(mood)]}
                stroke={theme.palette.paper}
                strokeWidth={3}
              />
            ),
          )}
        </Svg>
      </Animated.View>
    </>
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
 * The quiet week, said over the empty plot, with a way to speak when it is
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

/** What a screen reader says for the plot: each day and its mood word. */
function summaryOf(
  moods: readonly (number | null)[],
  dayLabels: readonly string[],
  t: Translate,
): string {
  return moods
    .map((mood, at) => {
      const day = dayLabels[at] ?? '';

      if (mood === null) {
        return `${day}: ${t('stats.dayNoEntries')}`;
      }

      const nearest = Math.min(MOOD_SCORE_MAX, Math.max(MOOD_SCORE_MIN, Math.round(mood)));

      return `${day}: ${t(MOOD_LABELS[nearest - 1] ?? 'mood.3')}`;
    })
    .join(', ');
}

