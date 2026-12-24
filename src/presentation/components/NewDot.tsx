import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

/**
 * The red dot over something new (owner's word, 2026-12-23): on the tab where
 * it is, and again in the corner of its card, so the one leads to the other.
 * Bare, with no count in it. Said aloud by whatever wears it.
 */
export function NewDot(props: { readonly style?: StyleProp<ViewStyle> }): React.JSX.Element {
  const theme = useTheme();

  return (
    <View
      style={[{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: theme.palette.danger }, props.style]}
    />
  );
}
