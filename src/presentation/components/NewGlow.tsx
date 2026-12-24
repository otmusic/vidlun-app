import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { NewDot } from './NewDot';

/** Long enough to be seen arriving, once the page itself has been taken in. */
const LIGHTS_AFTER_MS = 250;
const LIGHTS_FOR_MS = 450;

/**
 * The light a card with something new in it stands in (owner's word,
 * 2026-12-23). It comes on once and stays: only the record button moves
 * without stopping (§7.5). Laid behind the card's rows, over its own ground
 * and edge. The tab's dot is in its corner, inside the card's padding, where
 * no name can reach it however many lines it takes.
 */
export function NewGlow(props: { readonly radius: number }): React.JSX.Element {
  const theme = useTheme();
  const { reduceMotion } = theme;
  const light = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      light.setValue(1);

      return;
    }

    const lighting = Animated.timing(light, {
      toValue: 1,
      delay: LIGHTS_AFTER_MS,
      duration: LIGHTS_FOR_MS,
      useNativeDriver: true,
    });

    lighting.start();

    return () => {
      lighting.stop();
    };
  }, [light, reduceMotion]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        // Over the card's own 1pt edge rather than inside it.
        top: -1,
        left: -1,
        right: -1,
        bottom: -1,
        borderRadius: props.radius,
        borderWidth: 1.5,
        borderColor: theme.palette.accent,
        backgroundColor: theme.palette.accentSoft,
        opacity: light,
      }}
    >
      <NewDot style={{ position: 'absolute', top: 10, right: 10 }} />
    </Animated.View>
  );
}
