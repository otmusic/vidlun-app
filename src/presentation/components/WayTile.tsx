import { Pressable, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { useTheme } from '../theme/ThemeProvider';

/**
 * One of two ways to say something, side by side with the other: by voice
 * or as text (canvas board LetterHow, 2026-12-15).
 */
export function WayTile(props: {
  readonly icon: IconName;
  /** The voice is the app's first way, so its circle is the filled one. */
  readonly solid: boolean;
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 132,
        borderWidth: 1,
        borderColor: theme.palette.line,
        borderRadius: theme.radii.tile,
        backgroundColor: theme.palette.canvas,
        paddingVertical: 22,
        paddingHorizontal: 12,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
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
