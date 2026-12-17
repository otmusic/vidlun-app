import { Pressable, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useTheme } from '../theme/ThemeProvider';

/**
 * One of two ways to say something, side by side with the other: by voice
 * or as text (canvas board LetterHow, 2026-12-15). `compact` is the shorter
 * pair inside a card, under an opened letter (board LetterReplyB,
 * 2026-12-17).
 */
export function WayTile(props: {
  readonly icon: IconName;
  /** The voice is the app's first way, so its circle is the filled one. */
  readonly solid: boolean;
  readonly label: string;
  readonly onPress: () => void;
  readonly compact?: boolean;
}): React.JSX.Element {
  const theme = useTheme();
  const compact = props.compact === true;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: compact ? 108 : 132,
        borderWidth: 1,
        borderColor: theme.palette.line,
        borderRadius: theme.radii.tile,
        backgroundColor: theme.palette.canvas,
        paddingVertical: compact ? 16 : 22,
        paddingHorizontal: 12,
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 10 : 12,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: props.solid ? theme.palette.solid : 'transparent',
          borderWidth: props.solid ? 0 : 1.5,
          borderColor: theme.palette.ink,
        }}
      >
        <Icon name={props.icon} size={22} color={props.solid ? 'onSolid' : 'ink'} />
      </View>
      <AppText variant="body" align="center" style={{ fontSize: 16 }}>
        {props.label}
      </AppText>
    </Pressable>
  );
}
