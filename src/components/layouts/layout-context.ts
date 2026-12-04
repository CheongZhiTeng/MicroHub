import { createContext, useContext } from 'react';
import type { routes } from '../../navigation/routes';
import { useWindowDimensions } from 'react-native';

type Workspace = (typeof routes)[keyof typeof routes]['workspace'];
export const ShellContext = createContext<{
  width: number;
  active: boolean;
  bottomNavigation?: boolean;
  workspace?: Workspace;
}>({ width: 0, active: false });

const legacyWorkspaces =
  process.env.EXPO_PUBLIC_SCREEN_V2_WORKSPACES?.split(',').map((name) =>
    name.trim(),
  ) ?? [];
export function usingLegacyScreen(workspace?: Workspace) {
  return (
    legacyShell || Boolean(workspace && legacyWorkspaces.includes(workspace))
  );
}
export const ContentWidth = createContext(0);

export function useContentWidth() {
  const { width } = useWindowDimensions();
  const content = useContext(ContentWidth);
  const shell = useContext(ShellContext);
  return content || shell.width || width;
}

export const layoutWidths = {
  dashboard: 1200,
  list: 1200,
  detail: 760,
  split: 1600,
  editor: 720,
  administration: 1520,
  authentication: 440,
  settings: 760,
} as const;
export type Layout = keyof typeof layoutWidths;
export const legacyShell = process.env.EXPO_PUBLIC_APP_SHELL_V2 === '1';
