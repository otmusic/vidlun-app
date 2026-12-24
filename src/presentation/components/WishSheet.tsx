import { useEffect, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';

import { LETTER_WISH_MAX } from '@/domain/entities/LetterWish';
import type { Translate } from '@/i18n';

import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Button } from './Button';
import { SheetClose } from './ModalSheet';
import { Sheet } from './Sheet';

/**
 * A wish the letter had and Vidlun did not find, or one never written down
 * (canvas board LetterCameAdd, 2026-12-22): a line in the person's own
 * words, and "Next" puts it in the letter's list, open for its answer.
 */
export function WishSheet(props: {
  readonly open: boolean;
  /** The letter has wishes already: "What else…" rather than "What…". */
  readonly more: boolean;
  readonly t: Translate;
  readonly onAdd: (text: string) => void;
  readonly onClose: () => void;
}): React.JSX.Element | null {
  const theme = useTheme();
  const { t } = props;
  const [text, setText] = useState('');
  const ready = text.trim().length > 0;
  const title = t(props.more ? 'letter.wishAddMoreTitle' : 'letter.wishAddTitle');

  useEffect(() => {
    if (!props.open) {
      setText('');
    }
  }, [props.open]);

  const close = (): void => {
    Keyboard.dismiss();
    props.onClose();
  };

  const add = (): void => {
    if (ready) {
      close();
      props.onAdd(text);
    }
  };

  return (
    <Sheet open={props.open} closeLabel={t('common.close')} onClose={close}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <View accessibilityRole="header" style={{ flexShrink: 1 }}>
          <AppText variant="display">{title}</AppText>
        </View>
        <SheetClose label={t('common.close')} onPress={close} />
      </View>
      <AppText variant="secondary" color="inkSoft">
        {t('letter.wishAddNote')}
      </AppText>
      <TextInput
        value={text}
        onChangeText={setText}
        accessibilityLabel={title}
        maxLength={LETTER_WISH_MAX}
        autoFocus
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={add}
        selectionColor={theme.palette.accent}
        style={{
          // No line height: iOS sets a one-line field's words at the bottom of it, under the cursor's middle.
          fontFamily: theme.type.body.fontFamily,
          fontSize: theme.type.body.fontSize,
          color: theme.palette.ink,
          backgroundColor: theme.palette.canvas,
          borderWidth: 1.5,
          borderColor: theme.palette.ink,
          borderRadius: theme.radii.tile,
          minHeight: 58,
          paddingVertical: 14,
          paddingHorizontal: 16,
          marginTop: 4,
          marginBottom: 4,
        }}
      />
      <Button label={t('letter.wishNext')} disabled={!ready} onPress={add} />
    </Sheet>
  );
}
