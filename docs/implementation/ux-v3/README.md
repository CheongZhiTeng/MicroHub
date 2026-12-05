# MicroHub V3 验证基线

阶段 0 固定 V2 源码为 `ece88ae6d133099e7d7ab6cc9cebb5dafadae022`。本阶段提交只涉及测试、测试依赖、CI 和文档，应用源码沿用该版本。测试夹具固定组别、资料及作业 ID、浏览器初始时间（2030-10-01 12:00 MYT）和时区。数据库内部时间由测试进程所在环境提供。

- [实测与限制](AUDIT_REPORT.md)
- [问题登记](PROBLEM_REGISTER.md)
- [Google Classroom 对照](CLASSROOM_COMPARISON.md)
- [旅程与计数](USER_JOURNEYS.md)
- [实施路线图](IMPLEMENTATION_ROADMAP.md)
- [测试计划](TEST_PLAN.md)
- [需求追踪](REQUIREMENTS_TRACEABILITY.md)
- [风险登记](RISK_REGISTER.md)

本地复跑需要 Node 24。运行以下命令会构建 GitHub Pages 测试产物、启动仅本机可访问的 HTTP 服务，并把截图和 JSON 写入 `dist/ux-baseline/`。

```sh
npm ci
npx playwright install chromium
EXPO_PUBLIC_SUPABASE_URL=https://microhub-preview.supabase.co \
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ci_placeholder \
PAGES_BASE_PATH=/MicroHub npm run build:pages -- dist/baseline-pages
CHROMIUM_PATH=playwright VISUAL_GITHUB_PAGES=1 \
VISUAL_EXPORT_DIR=dist/baseline-pages VISUAL_OUTPUT_DIR=dist/ux-baseline \
node scripts/visual-check.cjs
```

CI 的 `browser-baseline` 任务使用锁定版本的 Playwright，保留 `ux-baseline` 制品。临时定位失败时可用 `VISUAL_SIZE=phone VISUAL_SCHEME=light` 只跑一个组合。根路径 Pages 产物使用 `PAGES_BASE_PATH=` 构建并设 `VISUAL_PAGES_BASE_PATH=` 验证。后续用同一份夹具和浏览器对照 V3，记录新版本、网络和 CPU 条件，并随已批准的产品改动更新对应断言。

页面和 HTTP 接口属于测试环境。认证 HTTP 使用合成响应。资源和被测作业 RPC 运行在从仓库迁移构建的 PGlite 中，调用时设置对应合成用户和 `authenticated` 角色。独立 Supabase 服务流程见 [作业验收](../../HOMEWORK_ACCEPTANCE.md)。

阶段 1 的当前验收标准、性能口径和回退开关见[查询性能对照](PERFORMANCE_PLAN.md)，会话、权限变化和离线副本行为见[授权边界](SECURITY_REQUIREMENTS.md)。

阶段 2 的工作区、历史和角色入口见 [信息架构](INFORMATION_ARCHITECTURE.md)、[路由与历史](NAVIGATION_SPEC.md) 和 [角色入口与权限](ROLE_EXPERIENCES.md)。

阶段 3 的断点和复用规则见 [响应式壳层](APP_SHELL_SPEC.md)、[页面布局](LAYOUT_SYSTEM.md) 和 [组件复用](COMPONENT_MATRIX.md)。

阶段 4 的组件与样册见 [V3 设计系统](DESIGN_SYSTEM_V3.md) 和 [基础交互](INTERACTION_PATTERNS.md)。

阶段 5 的首页队列和回退方式见 [今日首页](screens/HOME.md)。

阶段 6 的四个切片和独立回退开关见 [学习工作区](screens/LEARNING.md)。

阶段 11 的同数据对照、真人验收任务和发布拦截见 [V2／V3 回归与对照](REGRESSION.md)。

阶段 12 的候选版本、制品、回滚演练和正式发布条件见 [发布检查清单](RELEASE_CHECKLIST.md)。
