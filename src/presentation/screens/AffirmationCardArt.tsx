import { forwardRef, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';

import { lightPalette, fonts } from '../theme/tokens';
import { charmTint, FACE_SHIFT, FaceMarks, ShapeOf, type Charm } from '../components/AffirmationCharm';
import { CARD_FORMATS, layoutCard, lineHeightAt, smallerSize, textWidth, type CardFormat } from './affirmationCard';

/** The words broken into lines, and the size they were broken at. */
export interface CardWords {
  readonly size: number;
  readonly lines: readonly string[];
}

/**
 * The shared picture, drawn at `width` points across. Always in the light
 * tint: it goes to other people's chats, whatever theme the phone is in.
 */
export const AffirmationCardArt = forwardRef<Svg, {
  readonly charm: Charm;
  readonly words: CardWords;
  readonly format: CardFormat;
  readonly width: number;
}>(function AffirmationCardArt(props, ref) {
  const spec = CARD_FORMATS[props.format];
  const tint = charmTint(props.charm.tint, false);
  const layout = layoutCard(props.format, props.words.size, props.words.lines.length);
  const { mark } = layout;
  const face = mark.size / 2;

  return (
    <Svg
      ref={ref}
      width={props.width}
      height={(props.width * spec.height) / spec.width}
      viewBox={`0 0 ${String(spec.width)} ${String(spec.height)}`}
    >
      <Rect x={0} y={0} width={spec.width} height={spec.height} fill={tint.fill} />
      <G transform={`translate(${String(mark.x)} ${String(mark.y)}) scale(${String(mark.size / 100)})`} opacity={0.55}>
        <ShapeOf shape={props.charm.shape} fill="#FFFFFF" />
      </G>
      <G
        transform={`translate(${String(mark.x + mark.size / 4)} ${String(
          mark.y + mark.size / 4 + mark.size * FACE_SHIFT[props.charm.shape],
        )}) scale(${String(face / 40)})`}
      >
        <FaceMarks face={props.charm.glyph} color={tint.deep} />
      </G>
      {props.words.lines.map((line, at) => {
        const place = layout.lines[at];

        return place === undefined ? null : (
          <SvgText
            key={at}
            x={place.x}
            y={place.baseline}
            fontSize={place.size}
            fontFamily={fonts.body}
            textAnchor={place.anchor}
            fill={lightPalette.ink}
          >
            {line}
          </SvgText>
        );
      })}
      <SvgText
        x={layout.wordmark.x}
        y={layout.wordmark.baseline}
        fontSize={layout.wordmark.size}
        fontFamily={fonts.display}
        letterSpacing={layout.wordmark.size * -0.03}
        textAnchor={layout.wordmark.anchor}
        fill={lightPalette.ink}
      >
        Vidlun
      </SvgText>
      <SvgText
        x={layout.address.x}
        y={layout.address.baseline}
        fontSize={layout.address.size}
        fontFamily={fonts.body}
        textAnchor={layout.address.anchor}
        fill={lightPalette.inkSoft}
      >
        vidlun.app
      </SvgText>
    </Svg>
  );
});

/**
 * Breaks the words into the picture's lines the way the system would set
 * them: an unseen line of text at the picture's own width, read back line by
 * line, a size smaller each time they run long. SVG cannot wrap on its own.
 */
export function CardWordsMeasure(props: {
  readonly text: string;
  readonly format: CardFormat;
  readonly onMeasured: (words: CardWords) => void;
}): React.JSX.Element {
  const [size, setSize] = useState(CARD_FORMATS[props.format].sizes[0] ?? 60);

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -20000, top: 0, opacity: 0 }}>
      <Text
        key={size}
        allowFontScaling={false}
        style={{
          width: textWidth(props.format),
          fontFamily: fonts.body,
          fontSize: size,
          lineHeight: lineHeightAt(props.format, size),
          textAlign: CARD_FORMATS[props.format].centred ? 'center' : 'left',
        }}
        onTextLayout={(event) => {
          const lines = event.nativeEvent.lines.map((line) => line.text.trim()).filter((line) => line !== '');
          const next = smallerSize(props.format, size, lines.length);

          if (next === null) {
            props.onMeasured({ size, lines });
          } else {
            setSize(next);
          }
        }}
      >
        {props.text}
      </Text>
    </View>
  );
}
