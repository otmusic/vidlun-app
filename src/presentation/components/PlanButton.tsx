import { Pressable, View } from 'react-native';
import { Path, Svg } from 'react-native-svg';

import type { Entitlement } from '@/domain/entities/Entitlement';
import type { Translate } from '@/i18n';

import { useTheme } from '../theme/ThemeProvider';
import { planLook } from './planLook';

/** The affirmation's size: the two circles mirror each other across the date. */
const SIZE = 44;
const BADGE = 17;

/**
 * The current plan, at the top left of Home (owner's word, 2026-12-16). One
 * page answers both ways: without a plan it sells the month, with one it is
 * the receipt and the way to manage it, so the button only opens it. Quiet on
 * purpose, an outline or a sand fill: the record button stays the one loud
 * thing on the screen.
 */
export function PlanButton(props: {
  readonly plan: Entitlement;
  readonly t: Translate;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const look = planLook(props.plan);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.t(look.label)}
      accessibilityHint={props.t('home.planHint')}
      onPress={props.onPress}
      style={({ pressed }) => ({
        width: SIZE,
        height: SIZE,
        borderRadius: SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: look.filled ? theme.palette.range : theme.palette.paper,
        borderWidth: look.filled ? 0 : 1,
        borderColor: theme.palette.line,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Crown color={look.filled ? theme.palette.ink : theme.palette.inkSoft} />
      {look.checked ? (
        <View
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: BADGE,
            height: BADGE,
            borderRadius: BADGE / 2,
            borderWidth: 2,
            borderColor: theme.palette.canvas,
            backgroundColor: theme.palette.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Svg width={9} height={9} viewBox="0 0 24 24">
            <Path
              d="M20 6 9 17l-5-5"
              fill="none"
              stroke={theme.palette.onAccent}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Drawn rather than taken from Feather, which has no crown. */
function Crown(props: { readonly color: string }): React.JSX.Element {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        d="M3.5 8.5 8 12.5l4-6.5 4 6.5 4.5-4-1.8 10H5.3Z"
        fill="none"
        stroke={props.color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M5.5 21h13" fill="none" stroke={props.color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}
