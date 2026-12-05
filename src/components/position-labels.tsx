import { View } from 'react-native';
import { positionTitle, type PositionName } from '../features/club/positions';
import { useLanguage } from '../locales/provider';
import { Badge } from './ui';

type LabeledPosition = PositionName &
  ({ id: string } | { position_id: string });

export function PositionLabels({
  positions,
}: {
  positions: LabeledPosition[];
}) {
  const { language } = useLanguage();
  if (!positions.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {positions.map((position) => (
        <Badge
          key={'position_id' in position ? position.position_id : position.id}
          label={positionTitle(position, language)}
        />
      ))}
    </View>
  );
}
