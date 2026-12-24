import { Pressable, View } from 'react-native';

import type { Translate } from '@/i18n';

import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { Volume } from './Volume';

/** By voice or as text, as two round buttons: the reply to a letter, and the next letter. */
export function TwoWays(props: {
  readonly t: Translate;
  readonly onPick: (by: 'voice' | 'text') => void;
}): React.JSX.Element {
  const { t } = props;

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 44 }}>
      <RoundWay
        icon="mic"
        solid
        label={t('letter.byVoice')}
        onPress={() => {
          props.onPick('voice');
        }}
      />
      <RoundWay
        icon="edit-3"
        solid={false}
        label={t('letter.byText')}
        onPress={() => {
          props.onPick('text');
        }}
      />
    </View>
  );
}

function RoundWay(props: {
  readonly icon: IconName;
  /** The voice is the app's first way, so its circle is the filled one. */
  readonly solid: boolean;
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { solid } = props;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => ({ alignItems: 'center', gap: 10, minWidth: 72, opacity: pressed ? 0.7 : 1 })}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: solid ? theme.palette.solid : 'transparent',
          borderWidth: solid ? 0 : 1.5,
          borderColor: theme.palette.ink,
        }}
      >
        {solid ? <Volume radius="round" strength={theme.isDark ? 0.45 : 0.36} gloss={0.3} /> : null}
        <Icon name={props.icon} size={24} color={solid ? 'onSolid' : 'ink'} />
      </View>
      <AppText variant="label" align="center">
        {props.label}
      </AppText>
    </Pressable>
  );
}
