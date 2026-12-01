import { View } from 'react-native';
import { Badge } from './ui';

export function PositionLabels({ titles }: { titles: string[] }) {
  if (!titles.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {titles.map((title) => (
        <Badge key={title} label={title} />
      ))}
    </View>
  );
}
