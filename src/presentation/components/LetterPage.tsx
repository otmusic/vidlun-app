import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import type { Translate } from '@/i18n';

import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';
import { fonts, MIN_TAP_TARGET } from '../theme/tokens';
import { AppText } from './AppText';
import { BackButton } from './BackButton';
import { StepBars } from './StepBars';
import { useTabBarTop } from './TabBar';

/** Which page of an opened letter this is, and of how many. */
export interface LetterPlace {
  /** One-based. */
  readonly step: number;
  readonly total: number;
}

/**
 * The top of every page of an opened letter: the way back, whose letter it
 * is, and the entry card's own bars, one a page (owner's word, 2026-12-24).
 */
export function LetterHeader(props: {
  readonly t: Translate;
  readonly title: string;
  readonly place: LetterPlace;
  readonly onBack: () => void;
  /** What stands on the right; the bin, on the letter's own page. */
  readonly action?: ReactNode;
}): React.JSX.Element {
  const { t } = props;
  const { step, total } = props.place;

  return (
    <View style={{ gap: 10, marginBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BackButton t={t} onPress={props.onBack} />
        <AppText variant="secondary" color="ink" align="center" style={{ fontFamily: fonts.strong, flexShrink: 1 }}>
          {props.title}
        </AppText>
        {props.action ?? <View style={{ width: MIN_TAP_TARGET }} />}
      </View>
      <StepBars step={step} total={total} label={t('card.step', { n: step, total })} />
    </View>
  );
}

/** The page's button, right above the tab bar however long the page is. */
export function LetterFoot(props: { readonly children: ReactNode }): React.JSX.Element {
  const sides = useDrawnSides();
  const tabBarTop = useTabBarTop();

  return <View style={{ ...sides, paddingTop: 10, paddingBottom: tabBarTop + 12 }}>{props.children}</View>;
}

/** A page after the letter's own: one thing asked, in the middle, and the way on at the foot. */
export function LetterPage(props: {
  readonly t: Translate;
  readonly title: string;
  readonly place: LetterPlace;
  readonly onBack: () => void;
  readonly foot: ReactNode;
  readonly children: ReactNode;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();

  return (
    <View style={{ flex: 1, backgroundColor: theme.palette.canvas }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: top, ...sides, paddingBottom: 24 }}
      >
        <LetterHeader t={props.t} title={props.title} place={props.place} onBack={props.onBack} />
        <View style={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 26 }}>{props.children}</View>
      </ScrollView>
      <LetterFoot>{props.foot}</LetterFoot>
    </View>
  );
}
