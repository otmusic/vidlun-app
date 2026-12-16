import { Pressable, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

/**
 * A pill on a rule, under the first few of a longer list, leading to the
 * rest: "Your months" under its two newest months, and a topic's page under
 * a step's five newest entries (owner's word, 2026-12-16).
 */
export function ShowAllPill(props: {
  readonly label: string;
  /** What the pill leads to, when the short label alone does not say it. */
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const rule = { flex: 1, height: 1, backgroundColor: theme.palette.line };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6 }}>
      <View style={rule} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.accessibilityLabel}
        onPress={props.onPress}
        style={({ pressed }) => ({
          minHeight: 44,
          justifyContent: 'center',
          borderRadius: theme.radii.pill,
          borderWidth: 1,
          borderColor: theme.palette.line,
          backgroundColor: pressed ? theme.palette.lineSoft : theme.palette.paper,
          paddingHorizontal: 18,
          flexShrink: 1,
        })}
      >
        <AppText variant="body" style={{ textAlign: 'center' }}>
          {props.label}
        </AppText>
      </Pressable>
      <View style={rule} />
    </View>
  );
}
