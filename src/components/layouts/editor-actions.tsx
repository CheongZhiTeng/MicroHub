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
    <EditorActionSlot.Provider value={setActions}>
      {children}
      {actions && (
        <View
          testID="editor-actions"
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 6,
            backgroundColor: theme.color.surface,
            borderTopWidth: 1,
            borderColor: theme.color.border,
            padding: 8,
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
