import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { Path, Svg } from 'react-native-svg';

import type { Translate } from '@/i18n';

import { AppText } from './AppText';
import { useTheme } from '../theme/ThemeProvider';

/** Where the player stands, for what is drawn under it to follow the voice. */
export interface PlaybackPlace {
  readonly atMs: number;
  /** True once it has been played, paused or not, and until it runs out. */
  readonly under: boolean;
}

/** How often the place is read while playing: often enough for a word to be lit as it is said. */
const FOLLOW_EVERY_MS = 200;

/** A fixed shape rather than the take's real amplitudes, which we do not keep. */
const WAVE = [
  8, 14, 22, 30, 18, 11, 25, 33, 20, 13, 9, 17, 28, 34, 24, 15, 10, 21, 31, 26, 16, 12, 19, 29,
  23, 14, 9, 18, 27, 20, 13, 10, 15, 8,
];

/**
 * The voice, kept and playable. The bars are a shape, not a reading of this
 * particular take: analysing a year of audio to draw a waveform would mean
 * keeping and processing far more of someone's voice than showing them a play
 * button is worth.
 *
 * Its own component so the player is created only for an entry that has audio
 * — hooks cannot be called conditionally.
 */
export function Playback(props: {
  readonly uri: string;
  readonly t: Translate;
  /**
   * `card` is the entry screen's own player; `inline` is the drawing's
   * smaller pill inside the year-ago card, on the canvas colour with no
   * border of its own.
   */
  readonly variant?: 'card' | 'inline';
  /** The played bars' colour: the entry's mood on its own page. The accent where none is given. */
  readonly tint?: string;
  /**
   * Rows inside the card, under the player: how the voice sounded (owner's
   * word, 2026-11-19) and the transcript (2026-11-24). Given as a function,
   * they are drawn with where the player stands, to follow the voice.
   */
  readonly footer?: React.ReactNode | ((place: PlaybackPlace) => React.ReactNode);
  /**
   * Where to stand before the first play, in milliseconds: the searched
   * word's place, give or take (owner's word, 2026-11-20). Null starts at
   * the beginning, as always.
   */
  readonly startAtMs?: number | null;
  /** A quiet line right under the controls, saying where the player stands. */
  readonly caption?: string;
  /**
   * Another screen is over this one. The player stops rather than sounding
   * from a page nobody sees (battery review, 2026-11-26: the year-ago voice
   * on home went on under the entry opened from it).
   */
  readonly covered?: boolean;
  /** The voice played on to its end: an opened letter then asks what to say to oneself now (2026-12-17). */
  readonly onEnded?: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const inline = props.variant === 'inline';
  const player = useAudioPlayer(props.uri, { updateInterval: FOLLOW_EVERY_MS });
  const status = useAudioPlayerStatus(player);
  const played = status.duration > 0 ? status.currentTime / status.duration : 0;
  const placedAt = useRef<number | null>(null);
  const { startAtMs, covered } = props;

  useEffect(() => {
    if (covered === true) {
      player.pause();
    }
  }, [covered, player]);

  /*
   * Once the file is loaded, and once per place: a later play from the
   * start is the person's own choice and is not undone.
   */
  useEffect(() => {
    if (startAtMs === null || startAtMs === undefined || status.duration <= 0) {
      return;
    }

    if (placedAt.current === startAtMs) {
      return;
    }

    placedAt.current = startAtMs;
    void player.seekTo(Math.min(startAtMs / 1000, Math.max(0, status.duration - 1)));
  }, [player, startAtMs, status.duration]);

  /* Standing somewhere other than the start, the clock says where. */
  const placed = placedAt.current !== null && status.currentTime > 0;
  /* Played at all: a pause keeps the place lit, a search's placing alone does not. */
  const heard = useRef(false);

  if (status.playing) {
    heard.current = true;
  }

  const { onEnded } = props;

  useEffect(() => {
    if (status.didJustFinish && heard.current) {
      onEnded?.();
    }
  }, [onEnded, status.didJustFinish]);

  const toggle = (): void => {
    if (status.playing) {
      player.pause();

      return;
    }

    // Rewind at the end, or a second tap does nothing and looks broken.
    if (status.didJustFinish || status.currentTime >= status.duration) {
      void player.seekTo(0);
    }

    player.play();
  };

  const controls = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.t(status.playing ? 'detail.pause' : 'detail.play')}
        onPress={toggle}
        style={({ pressed }) => ({
          width: inline ? 40 : 46,
          height: inline ? 40 : 46,
          borderRadius: 23,
          backgroundColor: theme.palette.solid,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed && !theme.reduceMotion ? 0.95 : 1 }],
        })}
      >
        <Svg width={17} height={17} viewBox="0 0 20 20">
          {status.playing ? (
            <Path d="M6.4 4h3.1v12H6.4zM10.9 4H14v12h-3.1z" fill={theme.palette.onSolid} />
          ) : (
            <Path d="M6 3.6 16 10 6 16.4z" fill={theme.palette.onSolid} />
          )}
        </Svg>
      </Pressable>

      {/*
        * Progress is the bars filling in rather than a line under them: the
        * waveform is already the shape of the take, and a second indicator
        * would be two ways of saying where you are.
        */}
      <View
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3, height: inline ? 28 : 34 }}
      >
        {WAVE.map((height, at) => (
          <View
            key={at}
            style={{
              flex: 1,
              height: inline ? Math.round(height * (28 / 34)) : height,
              borderRadius: 2,
              backgroundColor:
                at / WAVE.length <= played ? (props.tint ?? theme.palette.accent) : theme.palette.line,
            }}
          />
        ))}
      </View>

      <AppText
        variant="secondary"
        color="inkSoft"
        style={{ fontVariant: ['tabular-nums'], fontSize: inline ? 13 : undefined }}
      >
        {clock(status.playing || placed ? status.currentTime : status.duration)}
      </AppText>
    </>
  );

  if (inline) {
    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderRadius: 999,
          backgroundColor: theme.palette.canvas,
          paddingVertical: 6,
          paddingLeft: 6,
          paddingRight: 16,
        }}
      >
        {controls}
      </View>
    );
  }

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.palette.line,
        borderRadius: 26,
        backgroundColor: theme.palette.paper,
        paddingVertical: 14,
        paddingHorizontal: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>{controls}</View>
      {props.caption === undefined ? null : (
        <AppText variant="secondary" color="inkSoft" style={{ fontSize: 13, marginTop: -4 }}>
          {props.caption}
        </AppText>
      )}
      {props.footer === undefined ? null : (
        <View style={{ borderTopWidth: 1, borderTopColor: theme.palette.line, paddingTop: 12 }}>
          {typeof props.footer === 'function'
            ? props.footer({
                atMs: status.currentTime * 1000,
                under: heard.current && !status.didJustFinish && status.currentTime < status.duration,
              })
            : props.footer}
        </View>
      )}
    </View>
  );
}

function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));

  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
