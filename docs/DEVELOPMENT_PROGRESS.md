# Development progress

## Markings 第 2 阶段 · 认证表单 · 2026-12-05

发布分支基于 `2334a40`。登录、注册和找回密码共用学校邮箱控件，支持账号前半段、粘贴完整地址和邮箱自动填充。注册及重设密码显示「至少 8 个字符」，按实际错误反馈输入要求。PC 认证页缩小欢迎插画并优先展示表单。没有数据库迁移。

181 项项目测试及静态检查通过。使用隔离浏览器请求验证 1366×768、1920×1080 和 320×740 三种尺寸的登录、注册、找回密码及完整邮箱提交。正式站部署由 Pages 工作流执行。下一阶段建立 Markings 数据及 Teach 权限。

## 委员会职位双语名称 · 2026-12-05

分支 `work`。全权限管理员可新增及编辑英文／中文职位名。首页、个人资料、成员目录、小组名册和后台成员任命按界面语言显示。沿用职位 ID 及原有分配；旧职位在补录前显示原名。后台保留翻译前后的审计记录，并拒绝覆盖已更新的记录。数据库更新前，旧版读写接口继续可用。

迁移 `20261205120812_bilingual_committee_positions.sql` 已在隔离 PGlite 中执行，覆盖旧分配保留、两种名称读写、中文名校验、陈旧编辑、普通成员和匿名权限、停用及审计。390px Chromium 新增／编辑、个人资料语言切换及旧 RPC 回退均通过。Web 根路径、`/MicroHub`、iOS 和 Android 导出通过。

正式 MicroHub Supabase 迁移账本已核对。已应用双语职位迁移，按 Supabase 分配的版本 `20261205120812` 对齐仓库文件，避免重复执行。生产只读检查确认新字段及两个 RPC 存在，匿名没有写入 RPC 的执行权限。暂存项目未连接，浏览器交互以隔离库验证。旧职位的中文名由管理员补录。

## 登录页预渲染与深色模式 · 2026-12-05

分支 `work`。在 `b74d8e3` 的登录页预渲染基础上，使用与静态页面一致的初始主题完成浏览器接管，随后读取用户偏好和系统外观。复验首次打开、重载及系统明暗切换，避免深色设置仍呈现浅色表单。原生继续跟随系统外观。

## MicroHub V3 本地收尾 · 2026-12-05

分支 `work`，候选应用 `0609aab`。175 项项目测试、7 项 Edge 测试、Web 根路径及 `/MicroHub` 构建和 iOS／Android 导出通过。两个 Pages 制品各验证 31 个静态入口及对应脚本。Chromium 在四种视口和主题组合共通过 65 项页面检查，英文和简体中文登录页通过 200% 缩放、键盘与无障碍树检查。登录冷载 LCP p75 为 408 ms，表单可交互 p75 为 4.095 s，资料热切换 p75 为 132 ms。用同一隔离库切回稳定网页，原回执与授权范围通过复验。

正式站和发布分支均为 `e314d27`。暂存库及真人验收、独立发布授权仍待完成。详见 [发布检查清单](implementation/ux-v3/RELEASE_CHECKLIST.md)。

## MicroHub V3 阶段 12 · 发布准备 · 2026-12-05

固定候选 `0f8ec77`，核对远端 `main`、`codex/github-pages` 和正式站版本标记同为 `e314d27`。候选根路径及 `/MicroHub` 制品各通过 31 个静态入口检查。重新通过 174 项项目测试。候选与稳定版的 Supabase 文件树一致，未执行生产迁移或发布。正式发布仍受性能及人工验收门槛约束。见 [发布检查清单](implementation/ux-v3/RELEASE_CHECKLIST.md)。

本地在同一隔离数据库上切回稳定版，浏览器确认匿名访问不会显示回执，登录后仍可打开同一份回执，下载字节一致且组外访问被拒绝。切回只替换静态制品。正式站复查仍为 `e314d27`。

## MicroHub V3 阶段 11 · 回归与对照 · 2026-12-05

分支 `work`，以阶段 10 提交 `9eff18e` 为候选起点。重建 V2 固定基线与 V3，用同一夹具复验作业回执、搜索、资料和恢复流程。新增对照脚本、真人无提示任务记录和待验收门槛，见 [V2／V3 回归与对照](implementation/ux-v3/REGRESSION.md)。无数据库迁移，本阶段不部署生产。

扩展回归发现确认弹窗焦点可能落到滚动容器，已修复。V3 的九宽度双主题和根路径共通过 306 项 Chromium 页面检查，V2 手机对照通过 17 项。174 项项目测试与 7 项 Edge 测试通过，Web、iOS、Android 导出成功。

## MicroHub V3 阶段 10 · 跨平台优化 · 2026-12-05

分支 `work`，基于阶段 9 提交 `8ef8955`。共享控件按主题复用 React Native 样式。日历切换日期或离开页面时会取消过时请求，日期按钮使用清晰的键盘焦点样式。保留独立回退开关，未改 Expo 技术栈或数据库。当前网页构建可供本地验收，未部署生产。下一阶段按相同数据回归并对照 V2／V3。

174 项项目测试和 7 项 Edge 测试通过，Web、iOS 和 Android 导出成功。根路径及 `/MicroHub` 通过 50 项 Chromium 页面检查。九种宽度分别通过明暗主题、中英文布局及键盘输入检查。真实网络、200% 浏览器缩放、读屏和原生设备交互仍待验收。性能测量见 [性能测量](implementation/ux-v3/PERFORMANCE_PLAN.md)。

## MicroHub V3 阶段 9 · 账户及支持 · 2026-12-05

分支 `work`，基于阶段 8 提交 `7e3a046`。注册、会籍、资料和设置按阶段分组。网页恢复链接与原有验证码使用隔离临时会话。通知收件箱可按类型筛选，偏好可单独访问。隐私申请有提交回执，学校审核与本人申请分组。见 [账户及支持](implementation/ux-v3/screens/ACCOUNT.md)。

172 项项目测试和 7 项 Edge 测试通过，Web、iOS、Android 导出成功。根路径和 `/MicroHub` 共通过 66 项 Chromium 页面检查。320 CSS px 手机和深色桌面另行验证恢复链接有效和过期、待审核状态、通知偏好、隐私申请及学校回复、退出和换号。使用合成认证与隔离 PostgreSQL。无数据库迁移，未部署生产。邮件模板维持现状，托管 Auth、真实邮件收取及原生真机仍待验收。下一阶段为跨平台优化。

## MicroHub V3 阶段 8 · 管理工作区 · 2026-12-04

分支 `work`，基于阶段 7 提交 `c085bfb`。普通 Admin 保留会籍审核入口。完整后台拆成概览、成员、职位、邀请码、学会设置和审计分区，概览跳转保留对应筛选。小组内容与小组维护按页面分开，维护仍检查服务端授权。成员变更保留版本、原因与审计。见 [管理工作区](implementation/ux-v3/screens/ADMINISTRATION.md)。

165 项项目测试和 7 项 Edge 测试通过，Web、iOS、Android 导出成功。根路径及 `/MicroHub` 共通过 50 项 Chromium 页面检查。320 CSS px 手机和深色桌面另外验证普通 Admin 权限拦截、完整后台分区、成员变更预览、邀请码签发与撤销，以及从小组资料返回同一组的维护页。浏览器使用合成认证和隔离 PostgreSQL。本阶段无数据库迁移，未部署生产。托管与原生真机验收待安排。下一阶段为账户及支持。

## MicroHub V3 阶段 7 · 签到与社群工作区 · 2026-12-04

分支 `work`，基于阶段 6 提交 `c6ac758`。签到拆分当前和历史，授权范围控制创建入口。公告与活动可直达具体内容，独立日历可切月、周、议程，成员目录改用紧凑行。投票和任务新增按状态或权限筛选。既有写接口沿用，三个切片支持构建期回退。见 [签到与社群工作区](implementation/ux-v3/screens/COMMUNITY.md)。

163 项项目测试和 7 项 Edge 测试通过，Web、iOS、Android 导出成功。根路径与 `/MicroHub` 共通过 50 项 Chromium 页面检查。用合成认证和隔离 PostgreSQL 在 320 CSS px 手机、平板和桌面验证签到、公告、日历键盘操作、改期活动直链、投票、任务筛选及组外直链拒绝。无数据库迁移，尚未部署生产。托管与真机验收待安排。下一阶段为管理工作区。

## MicroHub V3 阶段 6 · 学习工作区 · 2026-12-04

分支 `work`，基于阶段 5 提交 `dbcb780`。按作业列表、学生提交、作者发布、批改与资料分成四个本地切片。作业列表记录来源行，提交检查突出版本确认。作者可在表单内检查服务端保存的草稿和受众后发布。教学工具收纳低频管理操作，资料库可把获授权的小组传入创建页。各切片保留独立构建回退，见 [学习工作区](implementation/ux-v3/screens/LEARNING.md)。

161 项项目测试和 7 项 Edge 测试通过，Web、iOS、Android 导出成功。Chromium 验证从首页到提交回执、编辑器内发布、连续两份发还及资料组外拒绝与移组撤权。浏览器使用合成认证及隔离 PostgreSQL。原生文件选择与托管 Storage、真机读屏仍待实测。本阶段无数据库迁移，尚未部署生产。下一阶段为签到和社群工作区。

## MicroHub V3 阶段 5 · 今日首页 · 2026-12-04

分支 `work`，基于阶段 4 提交 `fe15aea`。首页用现有授权数据展示个人作业、已发还反馈、签到和委员会任务。组内负责人按实际作业权限看到教学队列，管理员看到待审申请状态，委员会入口按任务接口权限展示。作业、公告和日历沿用范围选择，各分区可独立重试。队列使用现有接口的首页数据预览，完整列表继续可用。浏览器和角色验收口径见 [今日首页](implementation/ux-v3/screens/HOME.md)。

161 项项目测试及 7 项 Edge 测试通过。Web、iOS 和 Android 导出成功。根路径手机及子路径桌面合计通过 33 项 Chromium 页面检查。手机实测首页到指定作业为 1 次操作和 1 次路由切换，并验证提交回执及委员会任务直达。阶段 5 无新增迁移，尚未发布生产。下一阶段从学习工作区的作业列表切片开始。

## MicroHub V3 阶段 4 · 设计与交互组件 · 2026-12-04

分支 `work`，已合入正式学校邮箱修复 `e314d27`。本阶段新增语义状态色、统一按钮和字段反馈、资料列表分隔行与工具栏，以及共享编辑操作区的回退开关。网页的作业与活动编辑支持 MYT 日期选择，确认弹窗具备安全选项初始焦点和关闭回焦。见 [V3 设计系统](implementation/ux-v3/DESIGN_SYSTEM_V3.md) 和 [基础交互](implementation/ux-v3/INTERACTION_PATTERNS.md)。

159 项项目测试和 7 项 Edge 测试通过。Web、iOS、Android 导出成功，根路径手机与子路径桌面合计通过 33 项页面检查。本阶段无新增数据库迁移，生产尚未部署。开发样册已通过明暗主题、双语长文、320 CSS px 重排及键盘焦点的浏览器测试。原生读屏、系统日期选择和浏览器实际缩放仍待补充验证。下一阶段为今日工作区和角色行动队列。

## MicroHub V3 阶段 3 · 响应式壳层与布局 · 2026-12-04

分支 `work`，基于阶段 2 提交 `4c52bdf`。手机底栏、平板导航轨、桌面可折叠侧栏从同一路由登记生成，按会籍和角色显示。顶栏新增主内容键盘跳转并提供全站通知和账户菜单。共享页面布局覆盖八类页面，长表单有独立操作区，评阅按实际内容宽度切换为一、二或三栏。旧壳层与各工作区布局支持构建期开关。见 [响应式壳层](implementation/ux-v3/APP_SHELL_SPEC.md)、[页面布局](implementation/ux-v3/LAYOUT_SYSTEM.md)。

154 项项目测试和 7 项 Edge 测试通过，Web、iOS 和 Android 导出成功。Chromium 覆盖九种宽度及明暗主题，合计通过 289 项页面检查。根路径和 `/MicroHub` 的手机回归均通过，含 31 个静态入口、26 个保护页登录续接、键盘跳转和编辑草稿跨断点保留。另复测 820 像素导航轨和旧壳层回退。无数据库迁移，生产尚未部署。移动真机的软键盘、安全区、系统返回、VoiceOver 和 TalkBack 待验收。下一阶段为设计和交互组件。

## MicroHub V3 阶段 2 · 信息架构与历史 · 2026-12-03

分支 `work`，基于阶段 1 提交 `35283ad`。集中登记 31 个静态入口，新增学习、社群、管理和日历，旧 URL 与管理分区继续可用。小组快捷链接带组范围，登录续接仅转交允许的定位参数。列表安全筛选和页码更新当前历史，打开对象使用新条目。无来源的资料直链返回资料列表。兼容索引可在构建时切回旧工具菜单。见[信息架构](implementation/ux-v3/INFORMATION_ARCHITECTURE.md)、[路由与历史](implementation/ux-v3/NAVIGATION_SPEC.md)、[角色入口与权限](implementation/ux-v3/ROLE_EXPERIENCES.md)。

`npm run check` 通过 154 项测试及类型、Lint 和格式检查。Edge 类型检查和 7 项测试通过，Web、iOS、Android 导出成功。Chromium 在根路径和 `/MicroHub` 各通过 31 个直链及其中 26 个保护页的登录续接检查，也验证了资料详情的站内返回、浏览器前进后退和独立直链返回。两个手机浅色和一个桌面深色组合合计通过 50 项既有页面检查。浏览器使用合成账号和隔离 PGlite。生产尚未部署，本阶段无新增迁移。正式账号、原生返回键和真机无障碍仍需验收。下一步为阶段 3 的响应式壳层和布局。

## MicroHub V3 阶段 1 · 共享身份与查询 · 2026-12-03

分支 `work`，基于阶段 0 提交 `16d64a8`。资源库和作业列表共用会话身份，合并重复请求，取消无人等待的请求，并按账号、权限和查询范围隔离结果。作业和成员搜索支持 300ms 防抖及回车提交。从具体组进入编辑器时沿用该组，未指定组时由发布者选择授权范围。离线资料重连后复核范围与版本。两个试点支持独立回退，见[性能对照](implementation/ux-v3/PERFORMANCE_PLAN.md)和[授权边界](implementation/ux-v3/SECURITY_REQUIREMENTS.md)。

最终源码通过 `npm run check`，含 91 项组件与逻辑测试、5 项 Web 测试、43 项数据库测试，以及类型、Lint 和格式检查。Edge 类型检查和 7 项测试通过。Web、iOS、Android 导出成功，最终 Pages 构建通过 17 项手机视口回归。

Chromium 在九种宽度和明暗主题下完成 289 项页面检查，根路径另通过 17 项。全部 18 个组合从资料列表打开详情时新增的个人资料读取均为 0。手机连续输入六个字符的作业搜索请求由 6 次降至 1 次。浏览器测试还覆盖临时错误后的原位重试、同账号失去组权限及组外直链。测试使用合成身份和隔离 PGlite；正式账号和原生真机仍待验收。本阶段无数据库迁移，未部署生产。下一步为阶段 2 路由登记、旧链接兼容和返回规则。

## MicroHub V3 阶段 0：V2 对照基线 · 2026-12-03

在 `work` 分支固定 V2 源码 `ece88ae6d133099e7d7ab6cc9cebb5dafadae022`。修复过期资源视觉断言，以隔离数据库校验真实资源响应、下载内容、空态、拒绝和故障重试。新增六字符搜索请求计数、首页到作业与第 1 版提交回执，添加 CI 和 [V3 基线与验收索引](implementation/ux-v3/README.md)。

`npm run check` 通过 132 项测试，Edge 类型检查及 7 项测试通过。Expo 导出 Web、iOS、Android 成功，根路径与 `/MicroHub` Pages 产物各有 27 个静态入口。Chromium 在九宽度、两主题下通过 289 项页面检查，根路径另通过 16 项。首页到指定作业为两次操作，六字符搜索发出六次请求。隔离库验证八种身份的签到范围以及三人发布范围。

本次未新增或执行生产迁移。完整隔离 Supabase 服务因 Docker 镜像解压空间不足未能启动，正式站及真机验收仍待执行。下一步阶段 1 以资源详情和作业列表为试点，验证共享身份、请求防抖及权限变化后的数据隔离。

## 正式站学校邮箱修复 · 2026-12-04

从已发布的 V2 提交 `ece88ae` 建立紧急修复。注册、登录、密码重置和数据库接受有效的 `@foonyewsa.edu.my` 地址。学校邮箱仍需验证，并按现有审核或邀请码流程开通会籍。六位学号继续从原学生邮箱格式提取，其他地址的学号为空，现有学号和会籍记录保持原值。

迁移 `20261204054752_school_email_domain.sql` 已应用到正式 MicroHub Supabase，版本已核对。事务内验证了普通学校邮箱、外域拒绝、邮箱确认和会员权限，测试账号未保留。隔离数据库另验证审批及向无学号成员发布作业。正式验证码收件仍需真实学校邮箱验收。

## MicroHub V2 合并验收 · 2026-12-02

分支 `feat/v2-learning-resources`，基于学习资源库提交 `2f79b61`。按更新后的交付顺序，先完成计划内 V2 功能，再统一验证。新增单选投票和单题文字问卷、委员会任务、标签页内的离线大课资料、结课签到积分和徽章、隐私及账号删除申请。隐私申请由授权人员按学校流程实际处理。签到沿用六位数码。二维码已按最新要求从 V2 范围移除。AI 与原生小组件按原计划暂缓。

迁移 `202612020002_club_extensions.sql` 已在隔离数据库验证。已检查截止时间、重复答复、任务可见性、积分来源、申请处理权限、断网文件和退出清理。使用合成数据从实际归档恢复到新的隔离数据库，核对文件内容、答复数量、隐私状态和组内外权限。正式 Supabase 迁移、正式账号验收与托管 Auth/Storage 恢复仍待处理。发布与恢复步骤见 [V2 运维说明](V2_OPERATIONS.md)。

## V2 学习资源库 · 2026-12-02

开发分支 `feat/v2-learning-resources`。MH-09-01 已接入大课和小组受众。研教可发布 HTTPS 链接或一份不超过 5 MB 的 PDF、PNG、JPEG 或文本文件，编辑内容或撤下资料。活跃成员可搜索、进入详情和下载获授权的文件。权限沿用课程公告的研教和小组规则。资料和小文件通过 `202612020001_learning_resources.sql` 在一个事务中保存，下载按当前会籍、小组归属和资料版本重新检查权限，撤下时移除可下载内容。下载文件由用户保存，外部链接按目标网站的权限访问。

隔离 PostgreSQL 验证组内外、停用或移出小组、撤下、写入重试和并发版本保护。桌面与手机宽度的 Chromium 通过本地 Pages 产物连接测试数据库接口，覆盖发布、搜索、下载、编辑、撤下、组外深链以及中文大课链接。正式 Supabase 尚未应用此迁移。上线前先完成正式站小组权限验收，核对目标项目迁移账本，再在获授权的发布流程中应用迁移并跑资源库账号验收。原生实机验收继续暂停。

## 仓库转移后的 Pages 修复 · 2026-12-02

基于转移后的 main（3054ab8）重建发布修复。构建与部署验证使用 GitHub Pages 提供的 base_path。本地已分别检查根路径及 /MicroHub 子路径下的首页、登录、小组、活动、作业入口、JS 与 favicon。正式发布以部署工作流及线上版本文件为准，正式账号的组内外可见性待验收。

## 网页收尾 · 2026-12-02

分支 `feat/web-classroom-closeout`。签到区明确标明结束时间和个人状态，统计读取失败可单独重试。公告与活动优先显示标题、范围和时间，编辑后可返回已有列表。128 项项目测试通过。Pages 产物在桌面亮色、手机宽度深色完成 30 项视觉检查。独立本地 Supabase 与浏览器验证三人组活动、公告、组外学生隔离、公告故障重试与筛选恢复，以及作业、批改、签到和历史回执。没有新增迁移。项目方已报告上一批正式迁移完成，本环境无法连接正式站或托管数据库验证三方账号，线上业务验收待核对。

## 创建区与小组人数发布 · 2026-12-01

网页已在 `main` 与 `codex/github-pages` 发布至 `4db46c5`。[GitHub Pages](https://github.com/CheongZhiTeng/MicroHub/actions/runs/46619324600) 已确认线上版本与 15 个静态页面入口。正式 Supabase 迁移获授权，Cloud 缺少 Supabase 管理连接，正式账本及 `202612010002_group_publication_reach.sql` 的应用情况待核实。

## 网页创建入口与筛选 · 2026-12-01

作业、活动、公告、签到和小组页面复用独立创建操作区，用主题边线与留白区分创建和筛选。沿用原有新建页面、弹窗及角色条件。项目检查 128 项测试通过，Pages 构建及桌面 Chromium 亮暗主题 30 项页面检查通过。本批已在功能分支验证，正式发布待授权。

## 小组活动与公告受众 · 2026-12-01

在 `fix/group-audience-and-creation-sections` 修正 `class_reach`。按有效组员与带组研教去重计数，大课沿用全会有效成员。数据库用例覆盖四人学会、三人组、错误人数拒绝发布、组外管理者可见、组外学生不可见和停用成员。增量迁移 `202612010002_group_publication_reach.sql` 已在独立 Supabase 本地栈执行。正式库本次未执行，迁移记录待核对。

## 网页正式发布 · 2026-12-01

项目方已授权正式迁移与发布。`main` 与 `codex/github-pages` 已同步至 `8a7bcf9`。该提交通过 [GitHub 质量检查](https://github.com/CheongZhiTeng/MicroHub/actions/runs/46611532867)。[Pages 发布任务](https://github.com/CheongZhiTeng/MicroHub/actions/runs/46613753393/job/142526535125) 发布成功，并核对线上 `microhub-release.txt` 和 15 个公开入口的静态页面。

正式 Supabase 迁移 `202612010001_multiple_committee_positions.sql` 待执行。Cloud 当前无法连接生产库，也没有 Supabase 管理登录，因此未读取正式迁移记录。新版网页允许继续使用单职位管理。迁移成功后启用多职位分配和姓名旁的职位标签。下一步在已登录的 Codespace 对 `8a7bcf9` 执行 `db push --dry-run`，核对正式项目和迁移版本，应用后以 `migration list` 核实，再验证后台与成员名单。

## 全部工具、资料退出与多职位 · 2026-12-01

延续 `codex/ui-ux-overhaul@fba424f`，本轮以网页验收为主。退出登录移动到个人资料页，「全部工具」放到桌面侧栏最后。全权限后台可为同一成员分配多个委员会职位，成员目录、小组名单及本人资料和首页在姓名附近显示职位。迁移 `202612010001_multiple_committee_positions.sql` 已在隔离本地 Supabase 执行，正式库待另行授权。原有职位已用迁移前后测试核对。[专项记录](implementation/ui-ux-overhaul/UI_UX_PROGRESS.md)

## 手机作业回执与发还确认 · 2026-11-30

从 `codex/ui-ux-overhaul@cd4fe1a` 继续。学生提交后直接看到该作业的服务端回执，预览可返回编辑。研教在确认发还或要求修改前可再次核对成员、学号、作业和版本。权限、迁移和生产环境均无变更。手机视口的验收及截图见[专项记录](implementation/ui-ux-overhaul/UI_UX_PROGRESS.md)。

## 作业断网恢复 · 2026-11-30

研教保存或复制草稿时，各次写入沿用同一作业 ID 及原有服务端版本检查。保存失败后在编辑页重试，先核对服务端结果并保留输入。学生自动保存也可核对匹配的草稿回执；提交继续沿用原请求号。类型、代码规范及数据库测试、本地浏览器断线验收见[专项记录](implementation/ui-ux-overhaul/UI_UX_PROGRESS.md)。数据库和生产环境无需更新。

## 作业列表返回 · 2026-11-30

在实施分支 `codex/ui-ux-overhaul` 延续 `e844c45`。作业与提交历史按账号、角色、入口分别保留本次导航的位置。回到列表重新读取当前授权数据，第 2 页最后一条交完时回到上一页。独立本地 Supabase + 390 像素 Chromium 的 21 份作业场景已通过。无数据库迁移。

## 首页、导航与批改工作区 · 2026-11-29

独立分支 `codex/ui-ux-overhaul`。首页按当前班级范围优先显示作业与签到，批改名单随可用宽度调整，入会审核按页读取；以 100 及 1000 条模拟申请验证单页始终渲染 20 条。学会后台分区支持安全登录返回，操作记录可展开查看任命原因及字段变更。迁移文件没有变化。视觉对照、测试环境及待验收设备见[专项记录](implementation/ui-ux-overhaul/UI_UX_PROGRESS.md)。

## GUI 重构 Phase 0 · 2026-11-29

`codex/ui-ux-overhaul` 接入研究 PR #1，核对最新 main 的权限后台、路由及与研究基线的差异。详见[专项进度](implementation/ui-ux-overhaul/UI_UX_PROGRESS.md)。后续仅在实施分支推进。

## 学会后台导航与显示 · 2026-11-29

英文界面统一使用 Teach。学会后台顶部增设返回首页按钮，从直接链接进入也能返回。此次只更新界面和浏览器回归测试。用户提供终端截图确认正式库已应用 `202611280001` 至 `202611280003`，并于提交 `32150ab` 成功部署新版 `profile-avatar`。

## 学会后台客户端与验收 · 2026-11-28

分支 `codex/club-admin`，承接服务端提交 `2081f78`。头像菜单的管理入口集成概览、成员筛选、身份及资格变更、邀请码、委员会职位、学会设置和操作记录。已有审核入口继续供普通 Admin 使用。会长和副会长在资料与名单显示各自身份。Logo 复用私有头像存储与服务端校验。成员筛选同时识别带组的研教和组内学生，并将带组及组长关系纳入成员编辑的版本检查。

独立本地 Supabase 已应用 `202611280002_club_administration.sql` 和 `202611280003_club_roster_groups.sql`。数据库测试覆盖会长和副会长在他组发布作业与活动、读取附件及批改、发布公告、发起签到，以及晋升前已提交成绩与签到回执的保留。独立的 PostgREST 会话覆盖两人抢兑同一码和两名管理者同时变更同一成员。桌面及手机宽度的浏览器覆盖签发及兑换、任命、职位、实际 Logo 上传与移除。

117 项自动化测试、类型、lint、格式检查、Edge 类型检查、网页及 iOS/Android 导出通过。手机视口的页面回归检查通过。

正式 Supabase CLI 当前缺少管理登录，托管测试库、正式库迁移及新版 `profile-avatar` 部署仍待核实。最近一次用户确认的正式迁移是 `202611240002`。部署步骤见 [SETUP.md](SETUP.md#学会后台上线)。移动端验证以浏览器和双平台导出为限，原生真机尚待验收。

## 学会后台服务端 · 2026-11-28

分支 `codex/club-admin` 从 `188ed84` 开始。新增 `202611280002_club_administration.sql`。会长、副会长复用全权限管理层并可跨组签到，既有研教权限沿用原规则。晋升、退出和成员状态调整保留历史，角色变更检查目标版本、带组交接及最后一位有效全权限管理者。新增一次性邀请码、委员会职位、管理查询、审计及学会标志提交接口。本地库原版本 `202611280001`，已应用并核对 `202611280002`。数据库测试覆盖两种身份跨组权限、任免、出席与作业排除及恢复分配、邀请码撤销和过期。正式库和网页/手机验收状态另行记录。

## 活动关联签到 · 2026-11-28

分支 `codex/event-attendance`，承接 `3075062`。首页月历和活动列表进入活动签到。同一活动只关联一次，沿用标题及班级，保留原有签到权限。并发发起会返回已创建场次，只有首次创建返回签到码。活动被更新或取消后，旧页面不能发起签到。已产生的记录保留在出席历史。

项目方截图确认 `202611240001` 和 `202611240002` 已应用至正式项目 MicroHub。新增 `202611280001_event_attendance.sql` 已应用至独立本地库。正式库待应用。116 项自动化测试、类型、lint、格式及三平台导出通过。本地 Supabase 与双浏览器验证研教沿用活动标题与班级发起、学生手机签到、重新登录返回原活动查看回执及关场。数据库测试覆盖跨组、取消活动、过期修订号及重复发起。

## 出席 MVP 客户端及验收 · 2026-11-28

分支 `codex/attendance-mvp`，承接服务端检查点 `025ec98`。首页、出席列表和独立场次页接入同一后端。研教可开大课或自己负责的小组课，查看应到人数、换码、提前关场及更正；学生可签到、查看回执和历史出席率。名单在前台刷新，关场后学生只看本人的结果。研教可查最近 20 条更正，学生端无法读取原因。两名研教同时换码时客户端使用版本检查。

本地 Supabase 核对迁移历史已至 `202611240002`，包括 `202611240001_attendance.sql` 和 `202611240002_attendance_panel.sql`。116 项自动化测试、类型、lint、格式与 iOS/Android 导出通过。本地 Pages 导出连接测试库，双浏览器验证大课与小组课、并发签到回执、提前关场、更正及隐私，同时验证组长个人的大课作业提交及已发还成绩。正式库无管理登录，迁移和真实账号验收待项目方执行。Realtime 推送及原生真机仍待实测；本地浏览器已验证轮询刷新。

## 出席 MVP 服务端 · 2026-11-24

分支 `codex/attendance-mvp`。新增 `202611240001_attendance.sql`，冻结应到名单、限时六码、个人与场次限频、关场和带版本及原因的更正。到时按服务器截止即时计算缺席及关闭名单，无需等待定时任务。只通过 Realtime 广播无姓名的版本号。原始规格中的请假和普通 Admin 管理权由最新确认规则取代。已验证本地 Supabase 从 `202611230001` 迁移至 `202611240001`，数据库测试覆盖权限、换码、限频、重复回执和更正。正式库尚未应用或核实。本检查点后续为客户端和双浏览器验收。

## 月历选中日期的活动卡片 · 2026-11-23

分支 `codex/calendar-event-blocks`。点选日期后，每项活动以独立高对比色块展示，班级范围、标题、时间、地点和说明分行。当天活动显示紧凑时段，跨日活动保留起止日期；取消活动使用独立配色及文字状态。本次无数据库迁移。

在 320 和 1280 像素宽度使用 Chromium 验证浅深主题和取消状态，并检查手机截图。正常活动块的文字对比度在浅色主题最低为 7.28∶1，在深色主题最低为 5.27∶1。本地 Supabase 浏览器回归验证点选日期、活动地点、翻月及个人作业跳转。115 项自动化测试、TypeScript、ESLint、格式检查以及 iOS、Android、Pages 导出通过。原生真机外观尚未验证。

## 首页仅显示月历 · 2026-11-23

分支 `codex/month-calendar`。按最新需求移除手机与桌面的周视图和视图切换器。月历在同一天标出活动和个人作业截止，沿用班级筛选、马来西亚时区和收件人权限。点日期查看活动地点与作业，点作业可进入个人详情。沿用已有 `daily_due` 接口，本次无需数据库迁移；生产库上一批迁移状态未核实。

本地 Supabase 与 Pages 导出在 390 和 1280 像素宽度验证了直接打开月历、切换月份、查看小组活动地点，并验证手机点选截止日期后打开对应作业。完整检查通过 73 项应用、5 项网页和 37 项数据库测试，iOS 和 Android 导出成功。

## 作业讨论聊天与发布验收 · 2026-11-23

分支 `codex/discussion-brand`。作业参与者可打开独立讨论窗口，按发送人、马来西亚日期及星期阅读聊天。新旧消息分别用时间与消息 ID 定位；阅读历史时可跳至新消息。前台打开时每 10 秒同步，归档后只读，发送重试沿用同一请求 ID。沿用现有数据库行权限及发送接口。

独立手机和桌面浏览器连接本地 Supabase，验证 43 条历史分批加载、丢失发送回执后保留输入和重试去重、另一账号回复、阅读历史时收到提示及跳转。完整作业和会员流程回归通过。73 项应用、5 项网页、37 项数据库测试，以及 TypeScript、ESLint、格式、iOS/Android/Pages 导出通过。手机宽度浅色及深色主题共 30 项页面检查通过。原生键盘和桌面启动图标尚待真机确认。此次无需数据库迁移；上一批 `202611230001` 的正式执行状态仍待项目方核对。发布流程核对线上版本标记和主要直达页面。

## B 款应用图标与 favicon · 2026-11-23

分支 `codex/discussion-brand`。iOS 使用深蓝底、薄荷色双尖括号和连接点的图标，Android 自适应前景留出遮罩空间。网页使用同款图形；Pages 根据图标内容生成缓存版本号。已检查网页导出含 16 和 32 像素图层，首页、作业直达页和 404 入口均引用同一站点子路径。

## 双语日期和首页全名 · 2026-11-23

分支 `codex/discussion-brand`。首页问候使用当前语言的完整姓名，沿用现有姓名回退。作业、通知、公告、活动和管理记录的显示时间统一使用马来西亚时区，并按界面语言显示星期。时间输入及导出格式保持原约定。TypeScript 和 7 项相关测试通过，包括马来西亚周五跨到周六。此次无需迁移；正式库上一批迁移状态未核实。

## 班级创建入口与作业下一步 · 2026-11-23

分支 `codex/club-daily-workflows`。研教和组长按各自权限从小组进入相应编辑页；选择大课时沿用大课范围，无范围入口要求明确选择。正式发布显示班级与人数。学生卡片给出当前可执行的操作，回执和反馈入口优先显示对应记录；批改队列只列出当前有权批改的版本，发还成功后刷新并前进。传统名单仍可打开。

完整检查通过 72 项应用、5 项网页、37 项数据库测试，另通过 iOS、Android、Pages 导出和手机浅色主题 15 项页面检查。独立浏览器账号连接本地 Supabase 完成连续发还两份作业、组长从小组页发作业、公告和活动人数预览、周视图地点查看、菜单选图及跨组隔离验证。线上待应用数据库迁移；原生真机体验待验证。Pages 流程将校验正式发布的提交编号。

## 首页周日程 · 2026-11-23

手机默认按马来西亚周一到周日列出个人有效截止时间和可见活动，支持查看地点、进入作业、翻周及切换月历；桌面默认保留月历。已在手机宽度验证组内活动、地点及月历切换，本地数据库测试覆盖延期后的周边界及非收件人隔离。线上完整截止日程依赖 `202611230001`。

## 作业队列、发布人数与周日程的数据接口 · 2026-11-23

分支 `codex/club-daily-workflows`。新增迁移 `202611230001_daily_workflows.sql`，在本地 Supabase 核对上一版本 `202611220001` 后应用。列表、批改队列和本周截止查询沿用成员行权限；发布接口复用既有事务和鉴权，作业实际分配人数不符时回滚。公告和活动的可见人数包含可跨组查看的研教。数据库测试验证个人延期、越权隔离、批改后出队、预览人数变化和发布回滚。生产项目管理凭据当前不可用，正式库迁移待执行。

## 首页账号菜单 · 2026-11-23

分支 `codex/club-daily-workflows`。首页头像打开账号菜单，与「更多」共享入口、角色检查和退出逻辑。手机宽度浏览器已从菜单进入个人资料并完成头像更换。此项无需数据库迁移。

## 小组导航、首页日历与新建流程 · 2026-11-22

分支 `codex/calendar-profile-creators`，接续头像检查点 `dfc0472`。手机底部与桌面侧栏均可直接进入「我的小组」。首页按马来西亚日期显示月历，保留大课和小组范围，可逐日查看活动；原日历直达地址仍有效。研教从「更多」进入新建活动。新建小组打开弹窗，作业、公告、活动使用独立编辑页。放弃未保存内容时可选择继续编辑。

TypeScript、ESLint、格式检查、72 项应用测试、5 项网页测试、36 项数据库测试通过。4 个 Edge 入口通过 Deno 类型检查，7 项 Edge 测试通过。iOS、Android 与 GitHub Pages 导出成功。使用本地 Supabase 的独立账号在桌面、平板及手机浏览器尺寸验证了小组创建和分配、跨组公告访问、活动保存和放弃提示、首页切换月份、作业提交发还及头像操作。手机浅色主题另通过 15 项页面检查。原生真机选图及正式环境头像仍待验证。发布工作流会检查线上版本标记、首页与新建页。

## 个人头像 · 2026-11-22

分支 `codex/calendar-profile-creators` 从 `9c80082` 继续。个人资料页点头像选图，裁成正方形后可预览、取消、保存、更换或移除。首页、更多与成员目录复用同一头像组件。服务端重新解码并编码 256 像素 JPEG，使用私有对象和 120 秒签名链接；覆盖前核对上一版本。失败或过期的上传在后续头像操作时清理。

`202611220001_profile_avatars.sql` 已在本地 Supabase 从 `202611210005` 迁移并验证。数据库测试覆盖成员可见性、停用、所有权、写入权限、并发更换和移除。浏览器通过本地真实 Auth、Edge 与 Storage 验证了手机宽度的选择、取消、签名读取、更换和移除。现有资料可在迁移前继续使用。生产 Supabase 管理端返回 `AccessTokenRequiredError`；生产迁移与 `profile-avatar` 部署待项目管理员验证。下一检查点为导航、新建流程和 Pages 发布。

## 大课、小组课与日历 · 2026-11-21

分支 `codex/class-workspaces`，接续分组管理检查点 `b48eb39`。首页、作业、公告与活动日历提供全部课程、大课、我的小组范围；研教可选择其他启用的小组。成员只看到获授权的内容。活动支持创建、修改、取消和按马来西亚日期查询。大课作业使用个人提交，小组课可选择个人或共同提交。

本地 Supabase 已从 `202611210003` 依序应用 `202611210004_class_groups.sql` 和 `202611210005_class_calendar.sql`，并核对迁移记录。112 项自动化检查、TypeScript、ESLint、格式检查和 Deno 类型检查通过。iOS、Android 与 Web 导出成功。使用本地真实 Auth、数据库、Storage 和 Edge 在桌面、平板、手机宽度验证了分组、并发分配、作业提交与发还、跨组公告隔离、活动筛选，以及错误密码拒绝和正确密码归档。验收时发现活动直达链接在登录后跳回首页，已修复并重测。手机浅色主题的 15 项页面检查通过。

**线上待办。** 当前环境缺少 Supabase 管理登录，最后一次由操作者确认的正式库版本为 `202611210001`。在含本提交的发布目录核对 `supabase migration list` 和 `db push --dry-run` 的目标及差异，再应用待执行的迁移、部署 `delete-group` 并在托管环境验证。生产库应用 004 后，所有旧客户端的直接归档请求都会被拒绝。既有带组者若尚未取得研教角色，由已有研教在分组页面明确确认任命。

## 分组管理与删除保护 · 2026-11-21

在 `codex/class-workspaces` 上完成研教任命、分组管理和删除确认。新任命需明确确认全会管理权限；每位研教最多带一组，学生须先移出原组。删除会归档小组、解除组员关系并保留历史作业。仅服务端可在验证当前账户密码后执行归档，客户端旧归档入口已封闭。已有跨组带领记录保留，管理页列出冲突供研教处理。

迁移 `202611210004_class_groups.sql` 已应用到本地隔离的 Supabase，并核对迁移记录。PostgreSQL 测试验证组长人数、成员资格、跨组并发修订、普通账户不能归档和密码验证过期。Deno 类型检查通过。线上数据库及 `delete-group` Edge Function 尚待部署；浏览器验收在下一检查点记录。

## Club and group announcements · 2026-11-21

Branch `codex/club-announcements`. Active teachers can publish club-wide announcements and announcements for their own groups. Platform administrators can publish club-wide and Super Admins can publish to any active group. Members, including group leaders, read club posts and posts for their current active group. Home shows up to two recent posts from each of the club-wide and group feeds. The full announcement page includes an audience confirmation, permission-aware composer, paging, and refresh. An identical publication retry is idempotent and writes one audit entry. Pinning, attachments, engagement, and read receipts remain separate backlog items.

Migration `202611210003_club_announcements.sql` was applied on the isolated local Supabase stack after verifying `202611210002`; the local ledger confirms both. The same migration passed PostgreSQL role checks, including denial of direct table access, group-leader publication, former group visibility after a transfer, and access after suspension. Browser acceptance used isolated accounts and real local Auth and PostgreSQL to publish both scopes from a tablet layout, verify the home and feed on a phone layout, and confirm cross-group filtering. iOS, Android, and web exports passed. The same release guards homework publication while a file-rule change is saving so that immediate publication uses the refreshed assignment revision. Production access is unavailable in this workspace. The Pages client explains the pending database update until production applies the migration. Before production rollout, check the remote ledger and apply only the pending migrations through the existing deployment flow.

## Responsive homework workspace · 2026-11-21

Branch `codex/campus-homework-ui`, following shared-control checkpoint `7227a2a`. The teacher editor saves a private draft when attaching a reference, keeps subsequent edits in place and preserves revision checks. Desktop has a live summary alongside the form. Deadline, points, upload limits and late rules feed the same preview. Publication and scheduling wait for pending reference files. Students see their status, instructions, own work and latest receipt in order, with earlier submissions available on demand. Grading opens on awaiting review, with a split desktop roster and a return to the same mobile list. Choices support keyboard navigation and checked-state announcements; common actions retain touch targets, language switching and reduced motion.

Verification on the local Supabase stack covered desktop-to-phone handoff, uploading a real reference before preview, editing after upload, private draft/feedback, conflicting edits, returning and revising, group submissions, private downloads, and the file limit set in the editor. Compared 390, 820 and 1280 pixel screenshots against the preceding build. TypeScript, lint, formatting, all 110 automated checks and iOS/Android/web exports passed. The visual fixture for the notification inbox now uses the current RPC response and heading. The Pages workflow for UI commit `eeaf325` passed, including its live release-marker and route checks. A follow-up on this branch checks the inline eye after React Native finishes a viewport resize; the same 44-point target and containment assertions apply. The 320-pixel login flow passed and the follow-up passed the complete project checks. Physical devices and the production audience migration `202611210002` remain unverified. This release introduces no migrations.

## Teacher authoring and release verification · 2026-11-21

Audience selection comes first, with separate reference uploads, collapsed submission rules and a bilingual recipient count before publication. Browsers at desktop and phone widths uploaded reference PDFs and published individual/selected and group assignments against local Auth, PostgreSQL, Edge and private Storage. All 110 automated tests passed, including an upgrade from the old schema with a previously graded teacher submission. Android, iOS and web exports succeeded. Production needs only migration `202611210002`; the existing homework-files deployment is sufficient.

## Student assignment audiences · 2026-11-21

On `codex/homework-student-audience`, migration `202611210002` aligns candidate search, preview, scheduled and immediate publication, and late additions. Super admins and appointed teachers are excluded, including historical assignments and later appointments. Receipts and grades are retained. Verified the isolated ledger at `202611210001`, applied locally and passed 32 database tests. The operator confirmed the hosted ledger through `202611210001` and the homework-files deployment; the new migration is pending there.

## Shared draft labels · 2026-11-21

Chinese and English saving indicators and actions distinguish the shared group draft from a private response. The full project checks passed (108 tests). Desktop and phone-size browser sessions against the isolated Supabase stack verified the group label, explicit grading approval and successful batch return. Both fixes ship on the shared Pages branch; hosted migration remains pending.

## Bulk return consent · 2026-11-21

Migration `202611210001` makes bulk return opt-in per saved review revision. Private saves, corrections and requests to revise invalidate prior approval. The preview and bulk RPC both enforce it. Verified the isolated ledger through `202611200010` before applying the migration there; all 31 database cases passed including withheld scores and stale previews. Hosted migration pending.

## Homework release verification · 2026-11-20

Branch `codex/homework-complete`. Migrations `202611200008`–`010` complete snapshot reporting, archive filters, assignment audit history, detached receipt privacy, tracked grade corrections and scheduled file cleanup. Each migration batch was compared with the isolated Supabase ledger before application. Its latest version is `202611200010`. The local scheduler has publishing, expiry and object-cleanup jobs.

The full Pages browser rehearsal used real local Auth, PostgreSQL, the homework Edge handler and private Supabase Storage. A leader published group work, a phone-size browser submitted text and an attachment, the teacher saved a private grade and bulk-returned it, and the member saw the returned feedback. Analytics, the CSV download and the signed file download were exercised. Two independent signed-in teammates raced their saves and submissions; one draft edit won and each received exactly one receipt for the same team batch. The student submission, membership and concurrency regressions passed. The Expo iOS, Android and web bundles exported successfully. The [acceptance guide](HOMEWORK_ACCEPTANCE.md) records the remaining hosted and physical-device checks.

No hosted Supabase project is linked in this environment. Hosted migration history, Edge deployment, hosted file delivery and physical iOS/Android acceptance remain unverified. The code release uses the existing GitHub Pages workflow.

## Shared group submissions · 2026-11-20

Migrations `202611200006` and `202611200007` are applied to the isolated local Supabase ledger. Assigned students can edit one revision-checked group draft and submit it once for the eligible group snapshot. Each member receives a separate immutable receipt. Shared files map to each member's version; feedback and subsequent revisions are private. Group participants cannot grade the team's shared submission. Draft settings also support file-only intake and copying submission rules. PostgreSQL tests exercised conflicting edits, deduplicated hand-ins, private revision, file access and departure history. Hosted databases remain unmodified.

## Homework operations checkpoint · 2026-11-20

Migration `202611200005` adds scheduled publication with publisher reauthorization, assignment discussions, in-app deadline/return/grading reminders with per-user preferences, private reusable grading tools, per-version bulk return and a scoped grades report. The UI supports rubric scoring, comment reuse, batch preview/result details, completion analysis and CSV export. The isolated Supabase ledger was checked and migrations 002–005 applied in order. Production rollout and native device acceptance remain pending.

## Private homework attachments · local implementation

Migration `202611200004` introduces per-assignment limits, draft and reference metadata, immutable version binding and a Storage deletion queue. The Edge function authenticates uploads, inspects bytes, restricts types and size, and issues 60-second private download links under caller RLS. Mobile/web clients support picking files, progress and retry. The database suite covers pending upload denial, file-only receipts, private reads and privileged finalization. Hosted Storage/Edge rollout is pending.

## Homework scope and lifecycle checkpoint · 2026-11-20

Branch `codex/homework-complete`. Migrations `202611200002` and `202611200003` add group-scoped publishing, recipient snapshots, cross-group and self-grading restrictions, transfer history, audited published edits, close/reopen/archive, individual deadlines and excusal. The grading overview uses eligible recipients as the completion denominator. Local isolated PostgreSQL exercises these operations. Hosted migrations remain unverified. Attachment and daily-operation acceptance follow.

## Group foundation · 2026-11-20

Branch `codex/group-foundations`. The [confirmed group plan](GROUP_SYSTEM_PLAN.md) is the scope reference. **More → My group** supports bilingual lookup, roster and change history, teacher and leader appointments, transfers, activation and archival. Global Super Admins appoint teachers and transfer students. A teacher can manage their own roster using a regular member account. Students see the roster after activation. Group changes retain an audit trail and use transactional authorization and revision checks.

Migration `202611200001_groups.sql` was the only pending migration in the isolated local Supabase stack. Applied there after checking history through `202611190005`. The local ledger now includes `202611200001`. Hosted migration history is unavailable and hosted rollout remains pending. Older backends display a setup notice on the group route.

`npm run check`, the Pages export, and the Expo iOS, Android and web exports passed. The PostgreSQL tests covered two groups, transfers, inactive accounts, direct access, stale writes, leader limits and atomic replacement. Chromium sessions exercised a desktop coordinator, tablet teacher and phone-size student against real local Supabase, including approval, sign-in return, and competing teachers claiming one student. The existing homework browser and concurrency rehearsals passed. Physical-device and hosted database acceptance remain open.

Next increment: group-scoped homework recipients, publication, grading and direct release by group leaders, with self-grading and cross-group access denied. Group announcements and calendar integration follow.

## Base branch and Pages release · 2026-11-20 (Malaysia)

The release brings the latest app code to `main` and the existing `codex/github-pages` deployment branch. Finished releases now update both branches and verify the served commit through the Pages workflow. See [publishing instructions](../AGENTS.md#publish-finished-changes).

The language switch works against the previous Supabase schema. The profile form, directory and admin review use the available name fields. When homework RPCs are pending, the interface reports that Homework is unavailable. Hosted migration status is still unverified. The bilingual name fields and the homework backend become available when their respective migrations are applied.

## Chinese and English interface and profile names · 2026-11-20 (Malaysia)

The header switches between English and handwritten Simplified Chinese across the shared Expo app. The choice is saved on that device. Profile editing asks for Chinese name, English name and class. The dashboard and member directory prefer the name matching the interface language, and directory search accepts either name. Existing display names remain available as a fallback until members update their profiles.

Migration `202611190005_profile_names.sql` adds two nullable profile fields and grants updates under the existing profile row policy. The PostgreSQL suite verified preservation of legacy names and rejection of changes to another member's fields. `npm run check` passed. The Pages export and browser checks passed on desktop and a small phone viewport with HTTP fixtures, including the language preference after reload and preserving an unsaved profile edit across language changes.

The new migration has been verified locally. Apply it to the intended Supabase project through the existing migration process before previewing or deploying this build with hosted accounts. Hosted acceptance remains pending.

## Hosted staging acceptance · awaiting project connection · 2026-11-20 (Malaysia)

The working tree was clean on `codex/homework-mvp-a` at `4c623f8`. The staging preflight found no linked Supabase project, staging URL or Supabase credential in the Cloud environment. The CLI returned `AccessTokenRequiredError` for project discovery. The environment's outbound proxy rejected the HTTPS connection to `api.supabase.com` with CONNECT 403.

Hosted migration history, test accounts and browser results are unverified. No hosted migration, account creation, assignment write or deployment was performed. Resume when the owner identifies the dedicated test project or preview branch by its public Project URL. Establish access for that target through environment settings, compare its migration history and schema, then exercise the [acceptance flow](HOMEWORK_ACCEPTANCE.md).

## Homework MVP A · remote verification · 2026-11-20 (Malaysia)

Both GitHub Actions jobs passed for the implementation at `bd836c3` on `codex/homework-mvp-a`. The clean runner installed dependencies, ran the project checks, exported the app for all platforms, and checked and tested the Edge function in a separate job. GitHub reported two runtime deprecation warnings for the checkout and Node setup actions. [Quality run 44538208767](https://github.com/CheongZhiTeng/MicroHub/actions/runs/44538208767)

The four homework migrations are verified on the disposable local Supabase stack. During recovery, the working tree was clean and the remote Pages branch still pointed to `202636e`. Hosted staging history and iPad Safari / Expo Go device acceptance remain pending. Resume at the staging checks in [homework acceptance](HOMEWORK_ACCEPTANCE.md).

## Clean-runner verification · 2026-11-19

The feature branch's first remote Quality run exposed a pre-existing assumption in the independent Edge job. Deno attempted to use the Expo workspace's installed Node modules, which are absent in that job. A clean checkout reproduced the missing Supabase dependency. The workflow now resolves the Edge entry point's pinned npm import in Deno's own cache and runs its tests with isolated configuration. The corrected commands passed in a clean checkout with a fresh Deno cache and all six Edge tests passed. No migration accompanies this CI change. The application and migration acceptance checkpoint follows below.

## Homework MVP A · local acceptance · 2026-11-19

**Branch:** `codex/homework-mvp-a`. Publishing, private text/link submissions, versioned feedback, revision requests and the home dashboard passed local acceptance. The [rehearsal](HOMEWORK_ACCEPTANCE.md) and [feature matrix](FEATURE_MATRIX.md) describe the tested flows and remaining scope.

| Homework migration                          | Disposable Supabase PostgreSQL 17 | Hosted project |
| ------------------------------------------- | --------------------------------- | -------------- |
| `202611190001_homework.sql`                 | Applied and recorded              | Unverified     |
| `202611190002_homework_recipients.sql`      | Applied and recorded              | Unverified     |
| `202611190003_homework_roster_order.sql`    | Applied and recorded              | Unverified     |
| `202611190004_homework_revision_window.sql` | Applied and recorded              | Unverified     |

Before applying each subsequent version, the local CLI migration list showed it as the only pending version. The final database query confirmed all four homework versions and both foundation versions. The last migration rejects an unusable revision grant atomically. A closed assignment needs a valid personal deadline before a member can resubmit.

**Verification.** TypeScript, ESLint and Prettier passed. The app/web suites passed 77 tests. PostgreSQL passed 22 behavioral cases (24 reported results including the two suites). The membership Edge function passed Deno typechecking and six tests. Expo exported Android, iOS and web, and its offline dependency check passed. The Pages export served the authenticated assignment routes at the project base path. Four independent Chromium contexts used real local Supabase Auth, PostgreSQL and PostgREST. Additional authenticated sessions exercised competing writes. The existing visual regression suite passed 30 phone-dark and desktop-light checks using HTTP fixtures. The local Auth container's built-in health probe used the environment proxy; successful password sign-ins, authorized reads, denied reads and mutations verified the running service directly.

**Handoff.** Source and test data remained on the feature branch and disposable local stack respectively. No hosted migration or production Pages deployment was run. Next, compare the intended staging project's actual schema and migration history, apply the pending homework versions through the project workflow, then check iPad Safari and native Expo Go with designated test accounts. MVP B remains pending, including private attachments, exception/lifecycle management and completion reporting.

## Homework MVP A · roster and concurrency checkpoint · 2026-11-19

- Added server-side roster ordering by student ID, name or most recent submission before pagination. On narrow screens the selected submission has its own pane and a return-to-roster action. Existing four-argument roster callers remain supported. Homework editor deep links also survive web sign-in.
- Compared local Supabase history, then applied the only pending version, `202611190003_homework_roster_order.sql`. The full browser rehearsal passed with copy, deletion, supplemental assignment and switching the grading workspace between mobile and desktop widths. Concurrent requests through independent GoTrue sessions and PostgREST connections produced one winning draft write, one receipt for repeated submissions, one winning grader, one release for duplicate confirmations and consistent history during resubmission.
- No hosted migration or Pages publication. Next: finish boundary-case review, final regression checks and publish the isolated feature branch.

## Homework MVP A · assignment maintenance checkpoint · 2026-11-19

- Administrators can copy settings to a fresh draft, delete an unchanged unpublished draft after confirmation, and explicitly add named active recipients after publication. Adding a member preserves all existing receipts and feedback. Draft edits use the original revision even when the screen refreshes. The grading panel pins the version a reviewer opened.
- Migration `202611190002_homework_recipients.sql` was the sole pending version when compared with the local Supabase migration history. Applied it to the local test project. Hosted execution remains unverified. Added peer privacy, repeated additions, deletion permissions and stale deletion tests. Database suites passed (23 reported results including the two parents) and strict TypeScript passed.
- Next: run overlapping requests on the local stack and repeat browser acceptance with the maintenance controls.

## Homework MVP A · application checkpoint · 2026-11-19

- On `codex/homework-mvp-a` after database checkpoint `7e97eae`, the Assignments and My submissions routes, home card and private grading workspace now use the same Supabase RPCs on mobile and web. The author previews a saved draft before publishing. Student drafts autosave, keep unacknowledged edits in account-scoped memory, and offer explicit reconciliation. The desktop roster and grade panel share the mobile version history and release controls.
- Real-stack verification: applied migrations `202611140001`, `202611140002`, `202611190001` in a disposable local Supabase/PostgreSQL 17 instance. Queried its migration history. Four isolated browser contexts signed in through local GoTrue and exercised the Pages export, PostgREST and actual RLS. The rehearsal passed publication, non-recipient denial, cross-device drafts, visible conflict resolution, recovery after the successful submission response was dropped, draft grade privacy, release, revision, and authenticated deep-link refresh. See [reproduction](HOMEWORK_ACCEPTANCE.md).
- TypeScript, ESLint, 77 app/web tests, identity and homework database suites, formatting, and Expo iOS/Android/web exports passed. No physical-device or hosted homework acceptance has been recorded. Hosted migration status is unverified. The existing Pages deployment is still on its deployment branch.
- Next checkpoint: exercise real concurrent database requests and review the remaining first-batch acceptance cases.

## Homework MVP A · database checkpoint · 2026-11-19

- Branch `codex/homework-mvp-a` started from `366e9a4`. The remote Pages branch was verified at `202636e`.
- Implemented active-recipient snapshots, private synced drafts, immutable submission receipts, revision checks, staff-only grading drafts, append-only released feedback, separate revision grants and caller-scoped list/roster/count queries. All write paths serialize on the assignment or recipient and recheck permissions.
- Migration ledger addition: `202611190001_homework.sql` executed with both foundation migrations in a fresh local PGlite PostgreSQL database. Six homework scenarios passed (seven results including parent). Hosted history is unverified. This workspace has no linked project or database credentials; no hosted migration or Pages deployment was run.
- Next checkpoint: connect the existing Expo routes and dashboard, exercise mobile/desktop browser sessions, and verify real overlapping transactions. Files, photos and the remaining MVP B/V1 requirements stay in the original specification.

## Previous checkpoint · 2026-11-19 (Asia/Kuala_Lumpur)

- **Baseline:** `codex/github-pages` at `202636e` before this documentation checkpoint. The approved Modern Campus v2 interface and the GitHub Pages deployment are on this branch.
- **Completed:** Identity, profile, member directory, membership application and review, responsive design, theme switching, Pages build and deployment. The user confirmed the site opens and approved the style. GitHub Actions run [44508677772](https://github.com/CheongZhiTeng/MicroHub/actions/runs/44508677772) passed its live homepage and sign-in checks.
- **Remaining:** The homework route is an availability screen. Homework MVP A has not started. Real two-account cross-device homework acceptance is pending, as are later homework batches, attendance and other roadmap items. The user has previously reported hosted verification, login and initial administrator bootstrap. That evidence is separate from fixture tests and hosted migration-history verification.
- **Technical decisions:** Expo and GitHub Pages share the same Supabase project and UI. Use the [homework specification](HOMEWORK_SPEC.md) with the [original source requirements](SOURCE_REQUIREMENTS.zh-CN.txt) and [feature matrix](FEATURE_MATRIX.md). Preserve the existing Auth, role and RLS boundaries. The development and recovery procedure lives in [AGENTS.md](../AGENTS.md).
- **Verification baseline:** The Pages increment passed `npm run check` (77 app tests and 14 PostgreSQL scenarios, 15 results including the parent); 60 browser checks used HTTP fixtures. Live Pages verification checked the served Expo assets. The documentation checkpoint runs formatting and diff checks; it does not change runtime code.
- **Next concrete step:** When homework implementation is requested, start from the verified Pages baseline on a feature branch. Inspect existing authorization and migrations, then implement the MVP A data model with role and privacy tests.

### Migration ledger

| Version and file                       | In Git    | Local evidence                                | Hosted status                                                                                                    |
| -------------------------------------- | --------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `202611140001_identity_membership.sql` | Committed | Included in previously passing database suite | User reported running the setup SQL and successful identity flows. Exact migration history has not been queried. |
| `202611140002_private_storage.sql`     | Committed | Included in previously passing database suite | Exact migration history and hosted storage configuration are unverified.                                         |

No hosted migration was executed for this checkpoint. Before applying any future migration, inspect the intended Supabase project's recorded versions (for example via `supabase migration list --linked` if authorized and correctly linked). If setup SQL was run manually, compare the relevant schema with its migration before acting on a missing version entry.

## Historical progress

Foundation snapshot from 2026-11-17 (Asia/Kuala_Lumpur). Current phase: **MVP, increment 1 — identity and membership foundation**. MVP is not accepted or complete. No V1/V2 business functionality has begun; the UI branch includes clearly marked availability screens for future modules. Source requirements were fully extracted and all 76 items are preserved in FEATURE_MATRIX.md, including the inapplicable multi-club requirement.

## Implemented in this increment

- Expo SDK 58 / React Native 0.88 / React 19.3 / strict TypeScript / Expo Router; reusable mobile controls, five tabs, responsive width, keyboard-aware forms and explicit module availability messages.
- Real Supabase school-email signup, confirmation OTP, login, local logout, password recovery and global refresh-session sign-out after reset. Chunked native SecureStore persistence with serialized refresh/logout operations and foreground refresh; web uses in-memory sessions.
- Profile name/class editing, immutable student ID, active/suspended accounts; verified identity and membership gates.
- Membership applications, pending status, administrator approve/decline, searchable/paginated member roster. These call actual Supabase queries/RPCs; no production mock data exists.
- Seven normalized public tables with RLS/column grants, singleton club settings, separate roles/committee positions, audited role/status/configuration RPCs, transactional application review, one-time verified Super Admin bootstrap.
- Private Storage bucket defaults (object access deliberately unavailable until the attachment module); optional caller-authenticated Edge review function, typechecked but not deployed.
- Requirements/conflict analysis, architecture and full phased schema design, setup/deployment instructions, iPad Codespaces/Expo Go guide, GitHub Actions workflow and npm lockfile.

## Validation evidence

| Check                                                                               | Result / scope                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`                                                                 | Passed, strict TypeScript for app and Jest tests                                                                                                                                                                                                                                         |
| `npm run lint`                                                                      | Passed; scoped effect annotations explain network-loading state synchronization                                                                                                                                                                                                          |
| `npm test`                                                                          | 70 native/component/flow tests plus 5 React Native Web tests, including actual DOM clicks; passed                                                                                                                                                                                        |
| `npm run test:db`                                                                   | 14 behavioral PostgreSQL scenarios passed (15 reported tests including parent); actual migrations and bootstrap run in PGlite                                                                                                                                                            |
| `npm run format:check`                                                              | Passed after Prettier formatting                                                                                                                                                                                                                                                         |
| `npx expo export --platform all`                                                    | Android/iOS Hermes and web bundles exported successfully; not native binary/device execution                                                                                                                                                                                             |
| `npx expo install --check`                                                          | Offline bundled compatibility check passed; online Expo endpoint blocked by environment proxy                                                                                                                                                                                            |
| `deno check supabase/functions/review-membership/index.ts`                          | Passed                                                                                                                                                                                                                                                                                   |
| `npm audit`                                                                         | 0 high/critical; 29 moderate and 1 low transitive advisories in full dependency graph. Production-filtered graph reported 20 moderate and 1 low; Expo tooling/optional testing peers are included. Review upstream fixes before release. Do not force incompatible Expo/Jest downgrades. |
| Hosted Supabase/Auth/Storage/Edge/Realtime                                          | Not configured or tested; no project credentials supplied                                                                                                                                                                                                                                |
| Physical Android/iOS/iPad, Expo tunnel, visual/accessibility/performance acceptance | Not verified                                                                                                                                                                                                                                                                             |
| GitHub Actions                                                                      | Workflow prepared; no successful remote CI run claimed                                                                                                                                                                                                                                   |

Database scenarios cover first-admin bootstrap verification/single use, invalid school addresses, immutable identity, unverified denial, nonmember isolation, own-profile updates, role/status escalation denial, duplicate application idempotence, unauthorized reviews, approval/membership/audit atomicity, repeated review denial, last-admin guards, club update authorization, immediate suspension, rejected-application cooldown, immutable audit and RLS/grant coverage. The harness supplies only Supabase-owned auth/storage schemas; it does not simulate actual email delivery or Storage HTTP APIs. Multi-connection races still need hosted/local-stack integration tests.

## Remaining MVP work

1. Hosted acceptance of this module; complete club configuration/logo, invitation issuance/redemption, committee-position management, role/status/member-inactivation UI, avatars and generated Supabase schema types.
2. Assignments, attachments and private Storage policies/content validation; text/link/file/photo submission, status/history, grading and private feedback, basic statistics.
3. Secure six-digit attendance sessions, expiry/rate limiting/duplicate and concurrency protection, correction logs, personal records, server validation and authorized live roster.
4. Real academic/attendance dashboards and essential notification entry; complete MVP flow tests and internal build.

The Homework/Attendance tabs explicitly describe unfinished MVP modules; Events describes V1. They have no pretend records or inert action buttons. These destinations are navigation foundation, not completed features. Language/theme switching, communications, events, full notifications and all V2 extensions remain tracked and unstarted.

## Known limitations and risks

- Real Auth email/OTP/recovery, PostgREST embedded member queries, session lifecycle and complete signup-to-approval flows need staging/device acceptance. Frontend flow tests use controlled service responses; database authorization tests run real PostgreSQL.
- Registration confirmation must remain enabled in Supabase; SMTP and OTP templates must be configured. Backend format validation alone cannot establish ownership.
- No attachment uploads, signed URL handling, attendance logic or Realtime subscriptions are shipped. Bucket metadata tests are not Storage API security tests.
- No full administrative UI, Chinese translation, theme switcher, deletion workflow, backup/restore drill or native build. English copy centralization starts with navigation; remaining forms must move into locale dictionaries before V1 translation.
- Codespaces/tunnel depends on external provider availability. iPad handoff and accessibility have documented manual tests but no device evidence.
- Existing transitive dependency advisories need upstream resolution/review before production. No high/critical advisories were reported during this run.
- Auth email is intentionally immutable; school administrators must define account-ID correction and retention procedures. Suspensions retain history. There is no self-service account deletion yet.

## Manual configuration required

Create/configure a staging Supabase project; apply both migrations; set public environment values; enable confirmation and custom SMTP with OTP templates; bootstrap the intended verified Super Admin; agree school permission/privacy/retention policies. See SETUP.md. For iPad development publish this branch, open Codespaces, install dependencies and start Expo tunnel as documented. No secret/service role belongs in the client.

## GitHub status

Implementation commit `34a0826` is published on `codex/mvp-foundation`. Git push succeeded. Draft PR creation failed: the GitHub GraphQL API returned Forbidden, and `gh auth status` reported an invalid configured token. No PR was created and nothing was merged. Open [the prepared branch comparison](https://github.com/CheongZhiTeng/MicroHub/compare/main...codex/mvp-foundation?expand=1), use [PULL_REQUEST.md](PULL_REQUEST.md) as its description, review changes and CI, then merge through GitHub when ready. Keep the PR in draft until hosted/device acceptance for this increment is reviewed. A follow-up commit aligns Jest 30 with the Expo 58 test tooling and records this handoff.

## Recommended next Codex task

“Finish and verify the MVP membership module against my configured staging Supabase: exercise school signup/verification/recovery on Expo Go, bootstrap/approve a member, add tested invitation redemption and committee/club/role administration UI, generate schema types, and update the feature matrix. Keep V1/V2 unstarted.”

After that acceptance, implement private individual assignments and attachments as the next reviewable MVP increment. Do not start V1 until all essential MVP workflows have been reviewed and verified.

## 2026-11-15: Web preview repair

User screenshots confirmed Codespaces Web preview reaches the sign-in route, but React Native Web reports an empty text child inside View. Reproduced this exact error with the real React Native Web renderer for sign-in, signup, recovery and an empty optional subtitle. Converted string-valued JSX conditions to boolean conditions across the UI, preserving visible notices while omitting empty strings. Added four Web regression tests to the standard check command; they failed before the fix and pass afterward. No dependencies or database changes.

Screenshots separately show a global `window.ethereum.selectedAddress` error in Brave. No application code references ethereum; a browser-injected wallet script is suspected, not confirmed. Use Safari to isolate it. Do not add a fake wallet object or suppress global errors. Physical-device browser verification remains pending.

The user reports both initialization migrations succeeded and has configured Auth/SMTP/templates/public env values independently. These reports do not yet establish successful email delivery or complete hosted acceptance. Update Codespaces with `git pull --ff-only` on the existing branch and restart the Web preview; the ignored `.env` is preserved. Expo may independently update tsconfig.json include paths, so retain those local edits.

## 2026-11-16: Full foundation debugging review

Reviewed every application route, shared component/hook/library, migration, bootstrap script, Edge entry point and project/CI configuration. Scope, confirmed fixes and evidence are in [DEBUG_AUDIT.md](DEBUG_AUDIT.md). User screenshot showed a rejected short password, not an inert Create button; its message was incorrectly styled as success. The user changed the minimum password length to eight with at least one letter and digit. Hosted Supabase must be changed manually to match; no schema migration is needed.

Repaired error/success presentation; added password visibility/count feedback, resumed OTP verification and new recovery-code request paths; guarded duplicate actions and network deadlines; retained recovery completion when sign-out fails; validated public configuration before client creation; protected account-switch display and directory queries against stale state; fixed repeated search and punctuation; preserved secure-store cleanup metadata and Unicode chunks; made Edge payload/auth failures bounded and explicit. Checks passed: strict types, lint, 60 native tests, 5 Web tests, 14 PostgreSQL scenarios, 6 Edge tests, Edge typecheck, formatting, all-platform exports. No real school registration, email delivery or physical-device success is claimed. No V1/V2 work was started.

## 2026-11-16: Modern Campus UI branch

`codex/ui-redesign` restyles the existing application from the supplied Modern Campus reference. Shared tokens, professional SVG icons, original campus/study illustrations, rounded cards and mint active navigation cover auth, dashboard, profile, directory, admin review and module availability screens. Actual identity fields replace the reference’s fictional statistics; unfinished modules remain explicitly unavailable. No schema, Auth/session or permission changes; no V1/V2 business feature is marked complete.

Validation: 66 native/unit/component tests, 5 Web tests, 14 database scenarios, types/lint/format and Android/iOS/Web exports. Browser interaction/screenshot coverage at three viewport sizes uses isolated HTTP fixtures; hosted SMTP and physical-device acceptance remain pending. See [UI_REDESIGN.md](UI_REDESIGN.md) for comparison evidence and Codespaces branch instructions.

Next: user visual review on the UI branch, then resume hosted email/identity acceptance. Preserve the original feature branch until the user approves a merge.

## 2026-11-17: accessible motion and account-form refinement

Continued on the isolated `codex/ui-redesign` branch. Added reusable entrance/press animations with live system reduced-motion support, brighter shared surface tokens, colored dashboard summaries and module accents, and an illustration column that keeps text unobstructed. Refined the inline password eye/focus, live password-rule feedback, signup progress, keyboard submission and pasted verification/recovery codes. Existing authentication, authorization, account records and database schema are preserved. No dependencies were added in this follow-up.

Validation: 70 native/unit/flow tests and 5 Web tests, 14 PostgreSQL scenarios (15 reported tests), strict TypeScript, ESLint and formatting; all-platform Expo exports. Browser checks cover 45 screens/viewports, rendered press scaling and reduced-motion switching, inline eye placement/value preservation, keyboard signup and pasted verification codes, plus existing profile, member and admin flows. Browser responses are isolated fixtures; this is not hosted email delivery or physical-device evidence.

Next: preview this branch on the user's iPad/Android, review animation and keyboard behavior with accessibility settings, then resolve hosted SMTP and complete real signup/approval acceptance. Neither the original foundation branch nor `main` is merged by this work.

## UI integration review

The user requested an error check and integration. Reviewed UI tip `e012fa1` against foundation tip `230ba27`, then merged `codex/ui-redesign` into `codex/mvp-foundation` with a merge commit. The branches had no conflicts or intervening remote changes. The UI branch is retained; `main` remains unchanged.

Fresh validation passed: `npm run check` (70 native/unit/flow tests, 5 Web tests, 14 PostgreSQL scenarios / 15 reported tests, TypeScript, ESLint, formatting), Android/iOS/Web exports, and 45 browser screen/viewport checks with registration, inline password eye, reduced motion, profile, member navigation and admin approval. No blocking regression was identified in the reviewed scope. Database migrations and core identity/session/access modules match the pre-redesign foundation. See [INTEGRATION_REVIEW.md](INTEGRATION_REVIEW.md).

Continue development and preview from `codex/mvp-foundation`. Hosted SMTP, real end-to-end school-account flows and physical-device acceptance remain outstanding; the MVP is still incomplete.

## Modern Campus v2: responsive design system

Implemented on `codex/modern-campus-v2` from `536cb51`, pending user visual acceptance and merge. Added light/dark/system appearance with local preference persistence, theme-aware shared controls, compact action variants, desktop sidebar, authentication split layout, dashboard grid, responsive member/application rows, confirmation dialog, keyboard focus treatment, loading skeletons and a development-only component studio. No schema or core Auth/RLS change. The user explicitly brought appearance switching forward from V1; translations and other V1/V2 business features remain deferred. See [MODERN_CAMPUS_V2.md](MODERN_CAMPUS_V2.md).

The user has reported successful hosted verification-email delivery, login and first Super Admin bootstrap. Those are user-reported checks; this environment's browser tests still use fixtures. Ordinary-member real-device acceptance and full hosted end-to-end testing remain pending.

Validation for this branch: TypeScript/ESLint/formatting, 77 application tests, 14 PostgreSQL authorization scenarios, all three platform exports, and 150 browser screen checks across five widths and light/dark appearance passed. Browser flows use isolated fixtures. Live theme switching, unsaved form retention across breakpoints, and keyboard confirmation behavior are included. Rendered screenshots and reproduction steps are linked in the v2 design document.

## UI/UX 研究与设计交接

2026-11-28 · 研究以 `32150ab`（已合入会长后台）为基线。研究分支仅提供文档，目标设计为 Proposed。详见 [设计索引](design/README.md)、[研究与实施最新状态](implementation/ui-ux-overhaul/UI_UX_PROGRESS.md) 和 [Codex 实施入口](implementation/ui-ux-overhaul/ULTIMATE_CODEX_PROMPT.md)。

GUI 实施分支的最新基线与验收数据见[专项进度](implementation/ui-ux-overhaul/UI_UX_PROGRESS.md#phase-1--本地基线)。

实施分支已完成共享主题和控件首批变更，双主题对比测试通过。数据库接口和生产发布单独追踪。

移动及桌面工作导航共用入口表。桌面增加日历直达，后台按已认证身份和旧库兼容条件路由。

GUI 重构的首页、作业状态、资源说明、审核分页及后台冲突／撤销确认已接入实施分支。受保护管理分区按白名单恢复。详细证据和剩余项在专项进度。
