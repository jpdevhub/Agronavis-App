import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { shapePath, type ShapeName } from './geometry';

/**
 * One Expressive shape, filled, with its content centred on top.
 *
 * The shape is laid out normally and the content floats over it, rather than
 * the reverse. Absolutely positioning the SVG meant trusting every parent to
 * establish a containing block — and where one did not, the shape escaped
 * its card and drew itself somewhere else entirely.
 */
export function Shape({
  name,
  size,
  color,
  children,
  style,
}: {
  name: ShapeName;
  size: number;
  color: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ width: size, height: size }, styles.wrap, style]}>
      <Svg width={size} height={size}>
        <Path d={shapePath(name, size)} fill={color} />
      </Svg>
      {children ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  content: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
