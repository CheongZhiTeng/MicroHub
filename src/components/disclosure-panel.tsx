import { useState, type PropsWithChildren } from 'react';
import { View } from 'react-native';
import { Card, Button } from './ui';

export function DisclosurePanel({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  return (
    <Card>
      <Button
        title={title}
        icon={open ? 'back' : 'chevron'}
        variant="secondary"
        expanded={open}
        onPress={() => {
          setVisited(true);
          setOpen(!open);
        }}
      />
      {visited && (
        <View style={{ display: open ? 'flex' : 'none', gap: 16 }}>
          {children}
        </View>
      )}
    </Card>
  );
}
