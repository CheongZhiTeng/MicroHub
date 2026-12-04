import { classicComponent } from '../component-variants';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/provider';

const EditorActionSlot = createContext<((content: ReactNode) => void) | null>(
  null,
);

export function EditorActionHost({ children }: PropsWithChildren) {
  const [actions, setActions] = useState<ReactNode>(null);
  const { theme } = useTheme();
  return (
    <EditorActionSlot.Provider
      value={classicComponent('actions') ? null : setActions}
    >
      {children}
      {actions && (
        <View
          testID="editor-actions"
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: theme.space.sm,
            backgroundColor: theme.color.surface,
            borderTopWidth: 1,
            borderColor: theme.color.border,
            padding: theme.space.sm,
          }}
        >
          {actions}
        </View>
      )}
    </EditorActionSlot.Provider>
  );
}

export function EditorActions({ children }: PropsWithChildren) {
  const publish = useContext(EditorActionSlot);
  useLayoutEffect(() => {
    publish?.(children);
    return () => publish?.(null);
  }, [children, publish]);
  return publish ? null : <View style={{ gap: 8 }}>{children}</View>;
}
