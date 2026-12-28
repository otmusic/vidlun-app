import { Pressable } from 'react-native';

import { useLargeText } from '../hooks/useLargeText';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

/** One choice in a track of them: the theme's three, the affirmation's three, the mood colours' two. */
export function Segment(props: {
  readonly label: string;
  /** Read aloud in place of the label, where the glyph says something the label does not. */
  readonly accessibilityLabel?: string;
  readonly chosen: boolean;
  readonly onPress: () => void;
  readonly glyph?: (colour: string) => React.ReactNode;
}): React.JSX.Element {
  const theme = useTheme();
  const large = useLargeText();
  const colour = props.chosen ? theme.palette.ink : theme.palette.inkSoft;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={{ selected: props.chosen }}
      onPress={props.onPress}
      style={{
        flex: large ? undefined : 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 12,
        paddingHorizontal: 4,
        borderRadius: 999,
        backgroundColor: props.chosen ? theme.palette.paper : 'transparent',
        // Lifted rather than outlined: a border inside a track this tight
        // reads as a second track.
        shadowColor: '#000',
        shadowOpacity: props.chosen ? 0.1 : 0,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
      }}
    >
      {props.glyph?.(colour)}
      <AppText variant="secondary" style={{ color: colour }}>
        {props.label}
      </AppText>
    </Pressable>
  );
}
