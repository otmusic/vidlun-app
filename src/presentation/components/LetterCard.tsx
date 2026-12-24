import { Pressable, View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { useLargeText } from '../hooks/useLargeText';
import { useTheme } from '../theme/ThemeProvider';

/**
 * A letter whose day has come (owner's word, 2026-12-15): the envelope, that
 * it is time to open it, and "Open". When it was written and how long it runs
 * are not said here: a typed letter has no length, and the letter's own page
 * says the day (owner's word, 2026-12-23). On home in place of the latest
 * entry, and in "Me" in place of "Record". At a large text size the button
 * goes under the words.
 */
export function LetterCard(props: {
  readonly title: string;
  readonly action: string;
  readonly onOpen: () => void;
  /** Inside a card of its own on home; bare inside the profile's section. */
  readonly framed: boolean;
}): React.JSX.Element {
  const theme = useTheme();
  const large = useLargeText();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.title}
      accessibilityHint={props.action}
      onPress={props.onOpen}
      style={[
        {
          flexDirection: large ? 'column' : 'row',
          alignItems: large ? 'flex-start' : 'center',
          gap: 14,
          minHeight: 52,
          paddingVertical: props.framed ? 16 : 17,
        },
        props.framed
          ? {
              borderWidth: 1,
              borderColor: theme.palette.line,
              borderRadius: 22,
              backgroundColor: theme.palette.paper,
              paddingLeft: 20,
              paddingRight: 18,
            }
          : null,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: large ? undefined : 1 }}>
        <Icon name="mail" size={20} color="ink" />
        <AppText variant="body" style={{ flex: 1, fontSize: 16 }}>
          {props.title}
        </AppText>
      </View>
      <View
        style={{
          borderWidth: 1.5,
          borderColor: theme.palette.ink,
          borderRadius: 999,
          paddingVertical: 10,
          paddingHorizontal: 18,
        }}
      >
        <AppText variant="secondary">{props.action}</AppText>
      </View>
    </Pressable>
  );
}
