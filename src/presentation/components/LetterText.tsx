import { useEffect, useId, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import type { Translate } from '@/i18n';

import { useTheme } from '../theme/ThemeProvider';
import { typeScaleCap } from '../theme/tokens';
import { AppText } from './AppText';
import { Icon } from './Icon';

/** A letter longer than this many lines is folded to the fewer, so what came true is not a long way down. */
const FOLD_FROM = 18;
const FOLDED_TO = 8;
/** About as many characters as go into that many lines, until the text itself is measured. */
const LONG = 700;
/** How much of the last lines goes into the paper. */
const FADE = 56;

/**
 * A letter's words in its card. A long one is folded, its last lines fading
 * into the paper, with "Show the whole text" under them (owner's pick,
 * 2026-12-22, canvas board LetterOneStates).
 */
export function LetterText(props: {
  readonly length: number;
  readonly whole: boolean;
  readonly onWhole: () => void;
  /** Its voice is playing: a folded text opens and stays open, for the word being said to be seen. */
  readonly following: boolean;
  /** Told as it folds and unfolds: a folded letter's end is not on the page. */
  readonly onFolded: (folded: boolean) => void;
  readonly t: Translate;
  /** The words themselves, lit where they are. */
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const [height, setHeight] = useState<number | null>(null);
  const line = (theme.type.quote.lineHeight ?? 0) * Math.min(fontScale, typeScaleCap.quote);
  const long = height === null ? props.length > LONG : height > line * FOLD_FROM;
  const folded = long && !props.whole;
  const { following, onFolded, onWhole } = props;

  useEffect(() => {
    onFolded(folded);
  }, [folded, onFolded]);

  useEffect(() => {
    if (following) {
      onWhole();
    }
  }, [following, onWhole]);

  return (
    <View>
      <View style={folded ? { height: line * FOLDED_TO, overflow: 'hidden' } : null}>
        {/* Out of the layout while folded, or the fold would limit the height it is decided by. */}
        <View
          style={folded ? { position: 'absolute', top: 0, left: 0, right: 0 } : null}
          onLayout={(event) => {
            setHeight(event.nativeEvent.layout.height);
          }}
        >
          {props.children}
        </View>
        {folded ? <Fade colour={theme.palette.paper} /> : null}
      </View>
      {folded ? (
        <Pressable
          accessibilityRole="button"
          onPress={onWhole}
          style={({ pressed }) => ({
            alignSelf: 'flex-start',
            minHeight: 44,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <AppText variant="label">{props.t('letter.showWhole')}</AppText>
          <Icon name="chevron-down" size={18} color="ink" />
        </Pressable>
      ) : null}
    </View>
  );
}

function Fade(props: { readonly colour: string }): React.JSX.Element {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={props.colour} stopOpacity={0} />
            <Stop offset="1" stopColor={props.colour} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
