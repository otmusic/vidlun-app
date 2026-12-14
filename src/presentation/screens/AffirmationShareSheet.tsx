import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, PixelRatio, Pressable, View } from 'react-native';
import type Svg from 'react-native-svg';

import type { Translate, TranslationKey } from '@/i18n';
import type { IClipboard } from '@/domain/ports/IClipboard';
import type { IFileSharer } from '@/domain/ports/IFileSharer';
import type { IPhotoLibrary } from '@/domain/ports/IPhotoLibrary';

import { AppText } from '../components/AppText';
import type { Charm } from '../components/AffirmationCharm';
import { Icon, type IconName } from '../components/Icon';
import { ModalSheet, SheetClose } from '../components/ModalSheet';
import { useLargeText } from '../hooks/useLargeText';
import { useTheme } from '../theme/ThemeProvider';
import { AffirmationCardArt, CardWordsMeasure, type CardWords } from './AffirmationCardArt';
import { CARD_FORMATS, type CardFormat } from './affirmationCard';

/** Where the picture and the words go: the share sheet, the photos, the clipboard. */
export interface AffirmationSharing {
  readonly fileSharer: Pick<IFileSharer, 'sharePng'>;
  readonly photoLibrary: IPhotoLibrary;
  readonly clipboard: IClipboard;
}

const FILENAME = 'vidlun-affirmation.png';
/** The preview's longer side, in points. */
const PREVIEW = 200;
const FORMATS: readonly CardFormat[] = ['square', 'story'];
const FORMAT_LABELS: Readonly<Record<CardFormat, TranslationKey>> = {
  square: 'affirmation.formatSquare',
  story: 'affirmation.formatStory',
};

/** What the last thing done came to. */
type Outcome = 'saved' | 'copied' | 'denied' | 'failed';

/**
 * What a screen reader hears, and, for what went wrong, the line under the
 * tiles. Saved and copied are said on the tile itself (owner's word,
 * 2026-12-14), so they leave no line.
 */
const OUTCOME_LINES: Readonly<Record<Outcome, TranslationKey>> = {
  saved: 'affirmation.saved',
  copied: 'affirmation.copied',
  denied: 'affirmation.photosDenied',
  failed: 'affirmation.shareFailed',
};

/**
 * The affirmation's share sheet (owner's word, 2026-12-14: canvas variant A,
 * opened from a button at the bottom of the page as in B): the picture it is
 * shared as, square or story, then share it, save it to Photos or copy the
 * words. The row that turned affirmations off went at the owner's word the
 * same day; the switch in Me does that. The three tiles look alike, none
 * drawn as if already chosen, and the one that saved or copied says so in
 * its own name (owner's word, 2026-12-14).
 *
 * The picture is drawn twice: small for the preview, and unseen at the size
 * it is sent at, so it comes out the same 1080 pixels across on any phone.
 */
export function AffirmationShareSheet(props: {
  readonly open: boolean;
  readonly charm: Charm;
  readonly text: string;
  readonly t: Translate;
  readonly sharing: AffirmationSharing;
  readonly onClose: () => void;
}): React.JSX.Element {
  const { t, sharing } = props;
  const theme = useTheme();
  const large = useLargeText();
  const [format, setFormat] = useState<CardFormat>('square');
  const [measured, setMeasured] = useState<Partial<Record<CardFormat, CardWords>>>({});
  const [busy, setBusy] = useState(false);
  /** Only what went wrong; saved and copied show on their tiles. */
  const [trouble, setTrouble] = useState<'denied' | 'failed' | null>(null);
  /** The formats saved to Photos since the sheet opened: the other format is another picture. */
  const [saved, setSaved] = useState<ReadonlySet<CardFormat>>(new Set());
  const [copied, setCopied] = useState(false);
  const picture = useRef<Svg>(null);
  const words = measured[format];

  useEffect(() => {
    if (!props.open) {
      setTrouble(null);
      setSaved(new Set());
      setCopied(false);
    }
  }, [props.open]);

  useEffect(() => {
    setMeasured({});
  }, [props.text]);

  const say = (next: Outcome): void => {
    if (next === 'saved') {
      setSaved((current) => new Set(current).add(format));
      setTrouble(null);
    } else if (next === 'copied') {
      setCopied(true);
      setTrouble(null);
    } else {
      setTrouble(next);
    }

    AccessibilityInfo.announceForAccessibility(t(OUTCOME_LINES[next]));
  };

  const png = (): Promise<string> =>
    new Promise((resolve, reject) => {
      const svg = picture.current;

      if (svg === null) {
        reject(new Error('The picture is not drawn yet.'));

        return;
      }

      svg.toDataURL((base64: string | undefined) => {
        if (base64 === undefined || base64 === '') {
          reject(new Error('The picture could not be drawn.'));
        } else {
          resolve(base64);
        }
      });
    });

  const run = (work: () => Promise<Outcome | null>): void => {
    if (busy) {
      return;
    }

    // The last line stays until the next one replaces it, so the sheet does not jump while it works.
    setBusy(true);
    work()
      .then((next) => {
        if (next !== null) {
          say(next);
        }
      })
      .catch(() => {
        say('failed');
      })
      .finally(() => {
        setBusy(false);
      });
  };

  const ready = words !== undefined;
  const spec = CARD_FORMATS[format];
  const previewWidth = spec.width >= spec.height ? PREVIEW : (PREVIEW * spec.width) / spec.height;

  return (
    <ModalSheet open={props.open} closeLabel={t('common.close')} onClose={props.onClose}>
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <AppText variant="kicker" style={{ flexShrink: 1 }}>
            {t('affirmation.shareTitle')}
          </AppText>
          <SheetClose label={t('common.close')} onPress={props.onClose} />
        </View>

        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('affirmation.pictureLabel', { text: props.text })}
          style={{
            alignSelf: 'center',
            width: previewWidth,
            height: PREVIEW,
            borderRadius: format === 'square' ? 18 : 14,
            overflow: 'hidden',
            backgroundColor: theme.palette.lineSoft,
          }}
        >
          {words === undefined ? null : (
            <AffirmationCardArt charm={props.charm} words={words} format={format} width={previewWidth} />
          )}
        </View>

        <View
          style={{
            alignSelf: 'center',
            flexDirection: 'row',
            gap: 4,
            padding: 4,
            borderRadius: 999,
            backgroundColor: theme.palette.lineSoft,
          }}
        >
          {FORMATS.map((each) => {
            const chosen = each === format;

            return (
              <Pressable
                key={each}
                accessibilityRole="button"
                accessibilityState={{ selected: chosen }}
                onPress={() => {
                  setFormat(each);
                  setTrouble(null);
                }}
                style={{
                  minHeight: 40,
                  justifyContent: 'center',
                  paddingHorizontal: 18,
                  borderRadius: 999,
                  backgroundColor: chosen ? theme.palette.paper : 'transparent',
                }}
              >
                <AppText variant="secondary" color={chosen ? 'ink' : 'inkSoft'}>
                  {t(FORMAT_LABELS[each])}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: large ? 'column' : 'row', gap: 10 }}>
          <Tile
            icon="share"
            label={t('affirmation.share')}
            large={large}
            disabled={!ready || busy}
            onPress={() => {
              run(async () => {
                await sharing.fileSharer.sharePng(FILENAME, await png());

                return null;
              });
            }}
          />
          <Tile
            icon="download"
            label={t(saved.has(format) ? 'affirmation.savedShort' : 'affirmation.save')}
            large={large}
            disabled={!ready || busy}
            onPress={() => {
              run(async () => ((await sharing.photoLibrary.savePng(FILENAME, await png())) === 'saved' ? 'saved' : 'denied'));
            }}
          />
          <Tile
            icon="copy"
            label={t(copied ? 'affirmation.copiedShort' : 'affirmation.copy')}
            large={large}
            disabled={busy}
            onPress={() => {
              run(async () => {
                await sharing.clipboard.copyText(props.text);

                return 'copied';
              });
            }}
          />
        </View>

        {trouble === null ? null : (
          <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 2, marginTop: -6 }}>
            <AppText variant="secondary" color="inkSoft" align="center">
              {t(OUTCOME_LINES[trouble])}
            </AppText>
            {trouble === 'denied' ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => {
                  void Linking.openSettings();
                }}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <AppText variant="label" color="accentInk">
                  {`${t('affirmation.openSettings')} ›`}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        )}
      </View>

      {/* Unseen: the words broken into lines for each format, and the picture at the size it is sent. */}
      {FORMATS.map((each) =>
        measured[each] === undefined ? (
          <CardWordsMeasure
            key={`${each}${props.text}`}
            text={props.text}
            format={each}
            onMeasured={(found) => {
              setMeasured((current) => ({ ...current, [each]: found }));
            }}
          />
        ) : null,
      )}
      {words === undefined ? null : (
        <View pointerEvents="none" style={{ position: 'absolute', left: -20000, top: 0 }}>
          <AffirmationCardArt
            ref={picture}
            charm={props.charm}
            words={words}
            format={format}
            width={spec.width / PixelRatio.get()}
          />
        </View>
      )}
    </ModalSheet>
  );
}

/** One of the three actions: an icon over its name, or beside it at a large text size. */
function Tile(props: {
  readonly icon: IconName;
  readonly label: string;
  readonly large: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => ({
        flex: props.large ? undefined : 1,
        minHeight: props.large ? 56 : 88,
        flexDirection: props.large ? 'row' : 'column',
        alignItems: 'center',
        // From the top, so the icons line up when one name takes two lines.
        justifyContent: 'flex-start',
        gap: props.large ? 14 : 8,
        paddingTop: props.large ? 12 : 18,
        paddingBottom: 12,
        paddingHorizontal: props.large ? 18 : 8,
        borderRadius: theme.radii.tile,
        borderWidth: 1,
        borderColor: theme.palette.line,
        backgroundColor: theme.palette.paper,
        opacity: props.disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <Icon name={props.icon} size={22} color="ink" />
      <AppText variant="secondary" color="ink" align={props.large ? 'left' : 'center'}>
        {props.label}
      </AppText>
    </Pressable>
  );
}
