# V3 设计系统

浅色和深色以同一组语义 token 表达背景、面板、选中、处理中、成功、警告和错误。状态在两种主题下均同时显示文字。正文 16 px，标签和元信息 14 px。普通按钮 48 px，次要触摸控件至少 44 px。控件、面板和弹窗圆角分别为 8、12 和 16 px。阴影主要留给浮层。

`Panel` 沿用现有 `Card` 入口。资料列表使用 `RowList` 和 `ListItem`，搜索动作使用 `Toolbar`。编辑器动作区使用统一间距，并保留已有业务回调。开发样册在 `/design-system`，可切换双语和主题，并试用字段错误、选中行和确认弹窗。

构建时设置 `EXPO_PUBLIC_UI_V2_COMPONENTS=button,field,panel,toolbar,actions` 可逐个恢复指定组件的旧呈现。值为空时使用 V3。
