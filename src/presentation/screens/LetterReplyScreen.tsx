import { View } from 'react-native';

import type { Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { LetterPage, type LetterPlace } from '../components/LetterPage';
import { TwoWays } from '../components/TwoWays';

/**
 * The page after a letter (owner's word, 2026-12-24): what to say to one's
 * past self, with the two ways to say it and nothing said of where the answer
 * goes, which stays with the letter. Under the letter and its goals it was a
 * long scroll away and got lost.
 */
export function LetterReplyScreen(props: {
  readonly t: Translate;
  readonly place: LetterPlace;
  /** Back to the letter, as it was left. */
  readonly onBack: () => void;
  readonly onReply: (by: 'voice' | 'text') => void;
  /** To the next letter; null while another one waits, and this page is the last. */
  readonly onOnward: (() => void) | null;
  readonly onDone: () => void;
}): React.JSX.Element {
  const { t, onOnward } = props;

  return (
    <LetterPage
      t={t}
      title={t('letter.pageTitle')}
      place={props.place}
      onBack={props.onBack}
      foot={
        onOnward === null ? (
          <Button label={t('letter.done')} onPress={props.onDone} />
        ) : (
          <Button label={t('letter.wishNext')} onPress={onOnward} />
        )
      }
    >
      <View style={{ alignItems: 'center', gap: 34 }}>
        <View accessibilityRole="header">
          <AppText variant="display" align="center">
            {t('letter.replyTitle')}
          </AppText>
        </View>
        <TwoWays t={t} onPick={props.onReply} />
      </View>
    </LetterPage>
  );
}
