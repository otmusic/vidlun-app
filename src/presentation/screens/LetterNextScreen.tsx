import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { letterOpeningDay } from '@/domain/entities/FutureLetter';
import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { LetterPage, type LetterPlace } from '../components/LetterPage';
import { TwoWays } from '../components/TwoWays';
import type { LetterChoice } from '../hooks/useLetterFlow';
import { fonts, MIN_TAP_TARGET } from '../theme/tokens';
import { LetterDaySheet } from './LetterWhenSheet';
import { letterDay } from './letterWords';

/**
 * The last page of an opened letter: the next one (owner's word, 2026-12-24,
 * always a page of its own; a row under the reply since 2026-12-22). A year
 * on is picked to start with, and the two ways to write it are on the page
 * itself, so nothing is asked twice.
 */
export function LetterNextScreen(props: {
  readonly locale: Locale;
  readonly today: Date;
  readonly t: Translate;
  readonly place: LetterPlace;
  /** The day picked here before, when a take or a text begun from it was left; null for a year on. */
  readonly choice: LetterChoice | null;
  readonly onChoose: (choice: LetterChoice) => void;
  readonly onBack: () => void;
  readonly onStart: (choice: LetterChoice, by: 'voice' | 'text') => void;
  readonly onDone: () => void;
}): React.JSX.Element {
  const { t, locale, today } = props;
  const [picking, setPicking] = useState(false);
  const choice: LetterChoice = props.choice ?? { opensOn: letterOpeningDay(today, 'year'), delay: 'year' };
  const date = letterDay(choice.opensOn, locale);

  return (
    <>
      <LetterPage
        t={t}
        title={t('letter.title')}
        place={props.place}
        onBack={props.onBack}
        foot={<Button label={t('letter.notNow')} variant="ghost" onPress={props.onDone} />}
      >
        <View style={{ alignItems: 'center', gap: 26 }}>
          <View style={{ alignItems: 'center', gap: 12 }}>
            <View accessibilityRole="header">
              <AppText variant="display" align="center">
                {t('letter.nextTitle')}
              </AppText>
            </View>
            <View style={{ alignItems: 'center' }}>
              <AppText variant="body" color="inkSoft" align="center">
                {t(choice.delay === 'year' ? 'letter.nextNote' : 'letter.opensOn', { date })}
              </AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setPicking(true);
                }}
                style={({ pressed }) => ({
                  minHeight: MIN_TAP_TARGET,
                  justifyContent: 'center',
                  paddingHorizontal: 12,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <AppText variant="secondary" color="ink" style={{ fontFamily: fonts.strong }}>
                  {t('letter.changeDay')}
                </AppText>
              </Pressable>
            </View>
          </View>
          <TwoWays
            t={t}
            onPick={(by) => {
              props.onStart(choice, by);
            }}
          />
        </View>
      </LetterPage>
      <LetterDaySheet
        open={picking}
        chosen={choice}
        today={today}
        locale={locale}
        t={t}
        onClose={() => {
          setPicking(false);
        }}
        onPick={(picked) => {
          setPicking(false);
          props.onChoose(picked);
        }}
      />
    </>
  );
}
