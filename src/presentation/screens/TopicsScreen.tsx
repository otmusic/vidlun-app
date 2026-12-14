import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { TopicCounts } from '@/application/use-cases/GetTopicCounts';
import type { Theme } from '@/application/use-cases/GetWeekThemes';
import type { Locale, Translate } from '@/i18n';
import { countedKey } from '@/i18n/plural';

import { AppText } from '../components/AppText';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { mix } from '../components/colourMix';
import type { EntryDays } from '../components/entryDays';
import { Icon } from '../components/Icon';
import { PeriodTitle } from '../components/PeriodTitle';
import type { Period } from '../components/periodLabel';
import { RoundBack } from '../components/RoundBack';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';
import { MOSAIC_TILES, mosaicHeight, squarify, tileWeights } from './topicMosaic';

/** Half the gap between tiles, and their inset from the mosaic's edge: 4 between, 2 outside, as drawn. */
const TILE_INSET = 2;

/** Below this a tile shows its topic alone, smaller, as the drawing's smallest tiles do. */
const ROOMY_TILE = { width: 90, height: 70 } as const;

/**
 * How much of the canvas each tile's tone takes, in turn: the drawing's four
 * tones are the line colour washed toward the canvas by these amounts.
 */
const TILE_WASH = [0, 0.36, 0.68, 0.2] as const;

/**
 * "Your topics", behind the week's topics block: the topics of a period as a
 * mosaic, a tile's area its topic's share of the entries, and the period in
 * a pill beside the title (owner's pick, 2026-12-14, canvas variant C, over
 * the list of bars that opened the same day). A tile opens the topic's own
 * page. The topics past the mosaic's eight follow it as the rows the screen
 * had before, so none drops out of sight.
 *
 * Neutral tones only: a topic has no colour of its own, and the blue belongs
 * to the emotions.
 */
export function TopicsScreen(props: {
  readonly counts: TopicCounts;
  readonly locale: Locale;
  readonly today: Date;
  /** The first entry ever written. Nothing before it is worth offering. */
  readonly earliest: Date;
  /** The days with entries, which the calendar dots. */
  readonly entryDays: EntryDays;
  readonly t: Translate;
  readonly onBack: () => void;
  readonly onOpen: (topic: string) => void;
  readonly onPeriodChange: (period: Period) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { counts, t } = props;
  const tiled = counts.topics.slice(0, MOSAIC_TILES);
  const rest = counts.topics.slice(MOSAIC_TILES);
  const most = counts.topics[0]?.entryCount ?? 0;
  const total = `${t(countedKey('topics.total', counts.entryCount, props.locale), { n: counts.entryCount })} ${t('topics.tileOpens')}`;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.palette.canvas }}
      contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: TAB_BAR_ROOM }}
    >
      <RoundBack t={t} onPress={props.onBack} />
      <PeriodTitle
        title={t('topics.title')}
        period={{ from: counts.from, to: counts.to }}
        locale={props.locale}
        today={props.today}
        earliest={props.earliest}
        entryDays={props.entryDays}
        t={t}
        onPeriodChange={props.onPeriodChange}
      />
      {most === 0 ? (
        <AppText variant="body" color="inkSoft" style={{ marginTop: 24, marginBottom: 26 }}>
          {t('topics.countsEmpty')}
        </AppText>
      ) : (
        <View style={{ gap: 14, marginTop: 8 }}>
          <AppText variant="body" color="inkSoft">
            {t('topics.bigger')}
          </AppText>
          <Mosaic topics={tiled} locale={props.locale} t={t} onOpen={props.onOpen} />
          <AppText variant="secondary" color="inkFaint" style={{ fontSize: 13, lineHeight: 19 }}>
            {total}
          </AppText>
          {rest.length === 0 ? null : (
            <View style={{ marginTop: 10 }}>
              <AppText variant="secondary" color="inkSoft" style={{ marginBottom: 4 }}>
                {t('topics.others')}
              </AppText>
              {rest.map((topic) => (
                <TopicRow
                  key={topic.tag}
                  topic={topic}
                  most={most}
                  locale={props.locale}
                  t={t}
                  onOpen={props.onOpen}
                />
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

/** The tiles, laid out once the width is known. */
function Mosaic(props: {
  readonly topics: readonly Theme[];
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpen: (topic: string) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const height = mosaicHeight(width, props.topics.length);
  const tiles = squarify(
    tileWeights(props.topics.map((topic) => topic.entryCount)),
    { x: 0, y: 0, width, height },
  );

  return (
    <View
      accessibilityRole="list"
      onLayout={(event) => {
        setWidth(event.nativeEvent.layout.width);
      }}
      style={{ height, position: 'relative' }}
    >
      {tiles.map((rect, index) => {
        const topic = props.topics[index];

        if (topic === undefined) {
          return null;
        }

        const tileWidth = rect.width - TILE_INSET * 2;
        const tileHeight = rect.height - TILE_INSET * 2;
        const roomy = tileWidth >= ROOMY_TILE.width && tileHeight >= ROOMY_TILE.height;
        const entries = props.t(countedKey('topics.inEntries', topic.entryCount, props.locale), {
          n: topic.entryCount,
        });

        return (
          <Pressable
            key={topic.tag}
            accessibilityRole="button"
            accessibilityLabel={`${topic.tag}: ${entries}`}
            accessibilityHint={props.t('topics.openHint')}
            onPress={() => {
              props.onOpen(topic.tag);
            }}
            style={({ pressed }) => ({
              position: 'absolute',
              left: rect.x + TILE_INSET,
              top: rect.y + TILE_INSET,
              width: tileWidth,
              height: tileHeight,
              borderRadius: 14,
              overflow: 'hidden',
              padding: roomy ? 12 : 8,
              gap: 2,
              backgroundColor: mix(theme.palette.line, theme.palette.canvas, TILE_WASH[index % TILE_WASH.length] ?? 0),
              opacity: pressed ? 0.7 : 1,
            })}
          >
            {/* A tile's size is the chart, so its words stop growing before they spill out of it. */}
            <AppText
              variant="body"
              numberOfLines={1}
              shrinkTo={0.75}
              maxScale={1.3}
              style={roomy ? { fontSize: 15, lineHeight: 19 } : { fontSize: 13, lineHeight: 16 }}
            >
              {topic.tag}
            </AppText>
            {roomy ? (
              <AppText
                variant="secondary"
                color="inkSoft"
                numberOfLines={1}
                maxScale={1.3}
                style={{ fontSize: 13, lineHeight: 17 }}
              >
                {entries}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function TopicRow(props: {
  readonly topic: Theme;
  readonly most: number;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpen: (topic: string) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { topic, t } = props;
  const entries = `${String(topic.entryCount)} ${t(countedKey('feed.entry', topic.entryCount, props.locale))}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${topic.tag}: ${entries}`}
      accessibilityHint={t('topics.openHint')}
      onPress={() => {
        props.onOpen(topic.tag);
      }}
      style={{
        minHeight: 52,
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: theme.palette.lineSoft,
      }}
    >
      {/* At a large text size the count drops under the topic rather than breaking it mid-word. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 }}>
        <AppText variant="body" style={{ flexShrink: 1 }}>
          {topic.tag}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <AppText variant="body" color="inkSoft">
            {entries}
          </AppText>
          <Icon name="chevron-right" size={16} color="inkFaint" />
        </View>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.palette.range, overflow: 'hidden' }}>
        <View
          style={{
            width: props.most === 0 ? 0 : `${(topic.entryCount / props.most) * 100}%`,
            height: '100%',
            borderRadius: 4,
            backgroundColor: theme.palette.inkSoft,
          }}
        />
      </View>
    </Pressable>
  );
}
