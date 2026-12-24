import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

/** What appears on a page already open fades in where it is; nothing slides (§7.5). At once under Reduce Motion. */
export function FadeIn(props: { readonly gap?: number; readonly children: React.ReactNode }): React.JSX.Element {
  const theme = useTheme();
  const [shown] = useState(() => new Animated.Value(theme.reduceMotion ? 1 : 0));

  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: theme.reduceMotion ? 0 : 320,
      easing: Easing.bezier(0.2, 0.9, 0.3, 1),
      useNativeDriver: true,
    }).start();
  }, [shown, theme.reduceMotion]);

  return <Animated.View style={{ opacity: shown, gap: props.gap }}>{props.children}</Animated.View>;
}
