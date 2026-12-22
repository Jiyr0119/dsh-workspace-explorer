# 插件审计与「任务舱」整合规划

> 生成日期：2026-12-18 ｜ 运行环境：DSH 0.3.0-rc.3，profile `~/.dsh/profiles/desktop`
> 方法：9 个并行审读智能体逐插件读 README + 源码，1 个平台侦察智能体核实扩展点；本文件为主控汇总。
> 所有行号以**当前安装版本**为准，升级后需重新核对。

---

## 0. 结论（先看这一段）

1. **swarm 没坏，但"起不来"是设计如此**：插件已加载、10 个工具已注册、面板路由在线；但它只能由**用户手动输入 `/swarm <任务>`** 创建，agent 侧任何 `swarm_*` 调用都会报 `this session is not a member of an active swarm`。你让我"用蜂群"，我用工具是起不来的——要跑真蜂群，得你在输入框敲 `/swarm …`。
2. **别家插件的价值不在代码，在机制**：治理（typed verdict + basis）、证据绑定（commit/回执）、失败可见化（逐收件人投递回执）、预算裁剪、能力分级、追加重建。这些机制**值得抄，代码抄不动**（tower 6.2 万行、market 4.4 万行、remote 14.7 万行，且各自带强假设）。
3. **可以整合，但要整合"协议 + 体验"，不是把 9 个插件塞进一个包**。原方案（任务契约 + 门禁 + 聚合面板）经一轮对抗评审后**已降规模**：先只做"验收标准冻结 + 受信证据 + 单页台账"三件事，门禁与适配器推迟到证实有人每天用之后。
4. **评审的关键修正**：深度编排在本机已落灰（`/swarm` 零次成功、无公告板文件），而下载量集中在 context（709k）这类**可观测性/成本**工具上。因此 v0.1 的卖点不是"编排"，是"这个任务当时到底交没交付、证据是什么"；journal 只当缓存，事实源仍是会话日志。

---

## 1. 本机插件盘点（desktop profile）

### 1.1 自研（@jiyr0119，5 个，全部 active）

| 插件 | 版本 | 作用 | 备注 |
|---|---|---|---|
| dsh-workspace-explorer | 0.21.3 | 右侧栏文件树/搜索/@引用/冲突检测编辑 | 本仓库，17 个 client inject |
| dsh-git-review | 0.7.3 | 右侧栏逐文件 diff、按 hunk 暂存 | 7 个 inject |
| dsh-plugin-starter | 0.8.3 | 原生插件模板 + Typert Remote 示例 | 新插件应从这里起步 |
| dsh-service-console | 0.16.3 | 端口/服务发现与安全停止 | 11 个 inject |
| dsh-write-gate | 0.10.4 | write/edit/apply_patch 前人工放行 | 已挂在 tools/pre-execute |

### 1.2 第三方（9 个，全部 active；仅官方 `cua-macos` 加载失败，与本议题无关）

| 插件 | 版本 | 作者/许可 | 规模 | 市场热度 | 一句话 |
|---|---|---|---|---|---|
| dsh-swarm-board | 0.16.1 | SwinT / MIT | ~7.6k 行 | 6.7k 下载 | 协调者+成员+审计者，共享公告板，计划门禁，调研计票 |
| dsh-tower | 2.12.0 | Loui Finn / MIT | ~62k 行 | 6.6k 下载 | worktree 隔离 + commit 绑定评审 + 门禁合并 |
| dsh-context | 0.96.0 | 社区 / 见 LICENSE | ~大 | 709k 下载 | 逐请求上下文组成、成本、跨会话洞察 |
| dshmarket | 1.88.3 | 社区 / MIT | ~44k+27k 行 | 高 | 应用内插件市场、能力分级、安装流水线 |
| ds-harness-remote | 0.6.11 | 社区 / MIT | ~10 万行自研 | 215k 下载 | P2P/WebRTC 端到端加密远程访问 |
| dsh-agency-agents | 1.4.8 | michengai / Apache-2.0 | 331 专家 | 74k 下载 | 专家卡 + 专家团 + 召唤 |
| dsh-archive-manager | 1.8.3 | michengai / Apache-2.0 | ~4.1k 行 | 2.5k 下载 | 会话归档/恢复/诊断 |
| dsh-skills-manager | 1.5.18 | michengai / Apache-2.0 | ~15 文件 | 156k 下载 | 本机 Skills 统一加载与安全管理 |
| hindsight-coding-agents | 0.9.1 | vectorize / **无 license 字段** | 17MB | — | 只反思型长期记忆（默认走云） |

> 判读：`dsh-context / remote / skills-manager / market` 是"基础设施级"插件，下载量高出编排类两个数量级；`swarm / tower` 是"小众但机制深"的编排类插件。**编排类没有赢家，正是空位所在。**

---

## 2. swarm 体检报告

### 2.1 健康的部分（有证据）

| 检查项 | 结果 | 证据 |
|---|---|---|
| 插件已加载 | `include:swarm-board`，`fiberPhase: active` | `plugin_manager list_plugins` |
| 工具已注册 | 10 个 `swarm_*` 出现在当前工具面 | 本会话工具清单 |
| 面板路由已挂载 | `GET /__dsh-swarm-board/snapshot` 返回 **401 unauthorized**（鉴权中间件生效，而非 404） | `curl 127.0.0.1:50193` |
| 版本最新 | 0.16.1 = 市场最新 | `dsh-market` 目录快照 |
| 依赖兼容 | peerDeps `^0.3.0-rc.1`，本机 0.3.0-rc.3 | package.json |

### 2.2 用户视角的"问题"：四个真实成因

1. **入口只有命令**。`src/command.ts` 的 `createSwarmCommand` 是唯一 `store.create()` 调用点（`lib/index.js:1435`），启动时用 `agent.steer()` 下发协调者简报（`:1518`）。任何 agent 侧工具在无 swarm 时都抛 `this session is not a member of an active swarm`（`:180`）。**这不是故障，是权限设计**：防止模型自行拉起一支团队烧 token。结论：想让蜂群跑，必须由你输入 `/swarm`。
2. **从没成功跑过**。`~/.dsh/storages/swarm-board/` 不存在（persist 默认 true，创建即落盘），且所有会话日志里零 `swarm` 字样 → 说明历史上连一次成功的 `/swarm` 都没有。也解释了面板点开只有启动提示——**看起来像坏了，其实是没有数据**。
3. **计划门禁默认关闭**。`gate: off` 时 `swarm_plan` 会拒绝自身。若某个模型按"先出计划再动手"的直觉调用它，就会撞到一条错误，体感像 bug。
4. **审计者先占位**。默认 `auditor: true` 且先于协调者指令启动（`:933-951`）；`maxMembers: 8` 实际只剩 7 个干活名额。

### 2.3 代码层面的真缺陷（按严重度）

| 级别 | 问题 | 影响 | 证据 |
|---|---|---|---|
| 高 | `/snapshot` 与 `/stop` 只校验"同源凭据 + Sec-Fetch-Site/Origin"，不校验 agent 祖先链 | 同源页面脚本按 sessionId 即可读任意会话的公告板/成员目标，或停掉任意 swarm | `index.js:2501-2660` |
| 中 | 状态在模块级 store（`sharedStore ??=`），计划态/计票防重/已停名单都在内存 | 宿主重启丢计划与防重语义；改 `boardLimit` 必须重启 | `index.js:4235` |
| 中 | `stop` 是发 interrupt 即返回，不做回滚；无 per-member worktree；成员名永久占用 | "已全部停止"的报告之后仍可能有写入落地；替换成员必须换名 | `index.js:338`、README 已知限制 |
| 低 | `@all` 无唤醒预算；monitor 角色无"公告板安静时唤醒"机制 | 一次发帖可唤醒全部成员；monitor 形同虚设 | `index.js:40`、README |
| 低 | 门禁关闭时审计者的 `AUDIT:` 行只是散文，运行时不解析 | 格式写错也只花一轮，治理靠自觉 | `index.js:909` |

### 2.4 立刻可做的验证（1 分钟）

在**新对话**里输入：

```
/swarm 用三个成员评估本仓库测试覆盖，各自出一份结论
```

预期：左侧栏 **Swarm** 行变 Active；`~/.dsh/storages/swarm-board/<会话id>.json` 出现；成员在公告板上互 @。若想体验门禁，在 `cordis.patch.yml` 给 `swarm-board` 行加 `gate: plan`（需 `auditor: true`、`maxMembers ≥ 2`），协调者就必须先用 `swarm_plan` 提交、审计者裁定后才放人。

### 2.5 建议

- **保留** swarm 作为"用户显式启动的团队模式"：它的审计者与门禁是真设计，不该被自动化掉。
- **不要**指望 agent 自己起蜂群；把它当作**用户按下的红色按钮**。
- **补一个**"轻量自主编排"层（见第 5 节），让日常任务不必开蜂群也能有分工、证据与续接。

---

## 3. 别家插件值得学的东西

按四层提炼，每条注明可核验的设计点（细节见各插件 `lib/`）。

### 3.1 治理层：让"批准"变成可审计的状态迁移

| 机制 | 出处 | 为什么值得抄 |
|---|---|---|
| 裁定做成**工具调用**，`pass` 也必须带 `basis` 引用用户原话 | swarm `index.js:3565`、`:1095-1138` | 散文式审批无法防橡皮图章；带 schema 的裁定能被状态机读取 |
| 反对计数**跨修订累计**，达阈值才升级到人 | swarm `:1114-1138` | 一次否决不卡死流程，反复打回才找人 |
| 审计者用**平台写死的固定简报**，先于协调者启动 | swarm `:909`、`:933` | 评审标准不能由被评审者起草 |
| 稳定 **blocker code + nextAction** | tower `domain/shapes/blockers.js`（40 个）、`domain/errors.js`（46 个） | 失败可分支、可度量、可给用户下一步 |
| 加载时**严格校验配置**，失败仍可诊断（拒绝未知键、跨字段约束） | swarm `:1651-1745`、tower `domain/config/schema.js` | 拼写错误不再静默失效 |
| **red proof**：回归测试必须在 base 失败、在 tip 通过才发回执 | tower `domain/evidence-red.js:16`、`tools/verify.js:26` | "我加了测试"从声明变成 A/B 事实 |

### 3.2 证据层：把"做完了"绑定到不可变对象

| 机制 | 出处 | 为什么值得抄 |
|---|---|---|
| verdict 绑定 spawn 时记录的 commit，合并前比对 tip，变了报 `tip-moved` | tower `app/review.js:36-56` | 审查的是哪个提交不再含糊 |
| 回执用 `runId` 引用，旧 tip 的回执不算数 | tower `domain/gate.js:63-90` | 自述无法冒充实测 |
| 逐收件人**投递回执**（delivered/failed + harness 错误码），三处复用同一份数据 | swarm `deliverPost`、`:3224`、`:2447` | 沉默永远不会被读成成功 |
| 人类接受只能经 `userQuestions.ask` 选固定选项产生，工具参数无法伪造 | tower `host/acceptance.js:15,41-80` | "谁负责"写进状态机 |

### 3.3 可观测层：数据从日志重建，缓存只留头部

| 机制 | 出处 | 为什么值得抄 |
|---|---|---|
| 面板公告板可从**会话日志语义重建**（扫 `tool/call` 文本 + call id 配对 result），读不出就显示"未投递" | swarm `:1998-2095` | 插件自己的文件只是缓存，事实源是会话日志 |
| 逐**请求**（不是逐消息）建上下文快照；压缩后仍可回放"压缩前那几步" | dsh-context `lib/index.js:24` | 不可逆的压缩变成可回放 |
| 投影只存 **head-only**，明细按需从持久日志重折叠（`ver:37`） | dsh-context `lib/index.js:31` | 存储体积与明细深度解耦 |
| 工具 schema 的**插件级溯源**（包装 `tools.register`） | dsh-context `lib/index.js:25` | 回答"这些 token 是哪个插件吃的" |
| 响应体字节预算阶梯：裁帖子数→裁单帖→裁简报，**裁旧不截断** | swarm `:2271`、`:4098` | 面板永不返回半截帖子 |

### 3.4 信任层：能力分级与最小权限

| 机制 | 出处 | 为什么值得抄 |
|---|---|---|
| 能力三态：`[]`=扫过没发现 / `undefined`=没扫；五组分类（files/network/run/keys/host） | dshmarket `lib/types/registry.d.ts:112-122` + 客户端 `CAPABILITY_GROUPS` | 安全披露要能表达"未知" |
| 安装来源身份绑定（tarball 的 owner/repo 必须等于 entry） | dshmarket `sources.js:32-57` | 防供应链替换 |
| 外部来源技能标 `mutable:false`，realpath/符号链接与根重叠校验；state 读不出即全部停用并锁写 | skills-manager `core.js:617-640`、`:2469-2500` | 失败即关闭，而不是失败即放行 |
| 服务"影子覆盖"：复制原型方法 + 精确还原描述符 + Symbol 防重复 | archive-manager `workspace.js:439`、`:1558-1631` | 扩展官方服务而不替换它（也提醒：脆弱） |
| 传输热升级 + 双路赛跑（直连与 TURN 并行，3s 窗口） | ds-harness-remote `transport-upgrade.js`、`direct-preferred-race.js` | 不重连换腿；消灭串行 fallback |
| 专家卡 = frontmatter + Markdown，只读头部懒加载正文 | agency-agents `lib/src-*.js:5049,5074` | 331 个专家的上下文成本可控 |

---

## 4. 能不能整合成一个插件？

**能，但有边界。**

### 4.1 不能做的三件事

1. **不能把 9 个插件打进一个包**。tower 62k 行 + market 44k 行 + remote 14.7 万行，且都带自己的强假设（worktree 目录结构、安装流水线、P2P 会话）。合并只会得到一个没人能读懂、升级即炸的怪物——tower 自己的 README 都承认"如果你不会为它开 PR，Tower 很可能太重"。
2. **不能重写它们的执行引擎**。swarm 的团队协议、tower 的 worktree/merge、remote 的加密传输，各自都踩过大量真实坑；重写等于把坑再踩一遍。
3. **不能新开一套并行的"团队"**。那会变成第 4 种编排方式，用户更困惑。

### 4.2 能做的整合：一个"任务契约 + 聚合面板"

现有插件的共同缺口是**会话级任务的主语**：

- swarm 有团队，但没有"交付物/验收标准/证据/预算"，会话结束即散。
- tower 有 mission 与证据，但只服务 Git 代码任务，且工具面 23 个、与其它编排互斥。
- context 有预算数据，但不参与决策。
- 专家团有"人"，skills 有"能力"，hindsight 有"记性"，但没人把它们绑到一个任务上。

**整合点 = 任务卡（Mission）**：一个会话可以挂一张任务卡，卡上写清目标（引用用户原话）、验收标准、执行者、预算、证据、结论；执行仍交给现有工具，卡只负责**契约、门禁、取证、续接**。

---

## 5. 推荐方案 A：`@jiyr0119/dsh-mission-deck`（任务舱）

### 5.1 定位

> 不是第 4 种编排器，也不是第 5 个侧栏标签：**任务只有一个入口，证据只有一个出处，台账只出现一次**。

> **评审后修订**：v0.1 只做"记账本"，不做门禁、不做适配器、不做独立面板（先出聊天内卡片）。理由见第 12 节。

### 5.2 用户故事（标注版本，v0.1 只有 1 和 2）

1. **开任务**（v0.1）：`/deck 把 workspace-explorer 的搜索延迟降到 200ms 内` → 任务卡出现，列出验收标准，逐条可勾。
2. **取证**（v0.1）：模型用现有 `subagent`/`workflow`/`/swarm` 干活；每次交付调 `mission_evidence` 记一条产出（文件指纹 / 测试回执 / 提交 sha），自述与实测分开显示。
3. **门禁**（v0.3，默认关）：高风险任务 `/deck gate on`，模型必须先 `mission_plan` 提交分派，审计者子 agent 用 `mission_verdict` 裁定，`basis` 必须引用用户原话。
4. **续接**（v0.5）：会话中断/重启后 `/deck resume`，从会话日志重建任务与证据，接着干。

### 5.3 数据模型（日志为事实源，文件只是缓存）

**事实源是会话日志**（每次 `mission_*` 工具调用都在里面，抄 swarm 的教训）；`<DSH_HOME>/mission-deck/<rootSessionId>.jsonl` 只是加速缓存的投影，丢了可以重建。

缓存文件只追加，一行一个事件（`0600`，仅当前会话可读）：

```jsonc
{"v":1,"at":"...","kind":"mission/started","missionId":"m-...","goal":"<用户原话>","acceptance":["..."],"executor":"solo|fanout|swarm|tower|team","budget":{"contextTokens":120000,"maxAgents":4}}
{"v":1,"at":"...","kind":"mission/planned","planId":1,"assignments":[{"id":"a1","name":"...","brief":"..."}],"basis":"<用户原话>"}
{"v":1,"at":"...","kind":"mission/verdict","planId":1,"verdict":"pass|object","by":"auditor","basis":"...","reason":"...","fix":"..."}
{"v":1,"at":"...","kind":"mission/evidence","assignmentId":"a1","evidence":{"kind":"test|commit|file|review","ref":"...","tip":"<git sha 或文件指纹>","runId":"..."}}
{"v":1,"at":"...","kind":"mission/closed","outcome":"delivered|partial|abandoned","card":"<≤400 字任务卡>"}
```

规则（抄 tower/context 的纪律）：
- 原子写：`tmp + rename`；损坏行跳过并标注，不整文件失败。
- 头行 + 尾部窗口读取；面板默认只读最后 200 行。
- `mission_evidence` 的 `tip` 必须由**受信执行器**产生（git rev-parse / 文件哈希 / 测试回执），模型自述只算 `note`。
- **只读当前会话**，不按 sessionId 去读别人的任务；路径与用户原话落盘前做脱敏，文件权限 `0600`（同机第三方插件可能读 `~/.dsh`，见第 8 节）。
- 缓存有上限（默认 2000 行 / 90 天），清理只删缓存，不删会话日志。

### 5.4 工具面（3 个核心 + 3 个推迟）

**v0.1 只实现这三个**（永久 schema 税最小化）：

| 工具 | 谁能调 | 作用 |
|---|---|---|
| `mission_start(goal, acceptance[])` | 任意会话 | 冻结目标（引用用户原话）与验收标准；落 `mission/started` |
| `mission_evidence(kind, ref, tip?, note?)` | 执行者/协调者 | 记一条证据；`tip` 必须由受信执行器产出（git sha / 文件哈希 / 测试回执），没有则降级为 `note` 并显式标注"自述" |
| `mission_status()` | 任意会话 | 从会话日志重建台账（不另存状态），返回验收项 × 证据 × stale 的一屏摘要 |

**推迟到验证之后**（全部砍掉也不影响 v0.1 成立）：

| 工具 | 谁能调 | 作用 |
|---|---|---|
| `mission_plan(assignments[], basis)` | 协调者，仅 `gate: plan` | 提交分派，唤醒审计者（抄 swarm） |
| `mission_verdict(verdict, basis, reason?, fix?)` | 审计者，仅门禁 | 结构化裁定，拒绝无 basis 的通过 |
| `mission_close(outcome, card)` | 协调者 | 关卡，写任务卡，供续接/记忆 |

`mission_report` 不单独设工具——用 `note` 即可；进度看 `todo_write` 与工具调用本身，避免第三套状态。

### 5.5 展示（先聊天内，后右侧栏）

**v0.1 用聊天内卡片**（`tool.call.toolview` / `conversation.chat.node` 渲染 `mission_status` 结果），不新增侧栏行。理由：本机左侧已有 Plugins / Automation / Context Insights / Task Board / Free Search / Swarm / Archived sessions 七行，再加一行是"面板税"。

**v0.3 若自用两周仍在用**，再升级为右侧栏一页（与 workspace-explorer 同侧，不抢左侧）。

- **Header**：任务标题、状态徽章（进行中/待审/阻塞/已交付）、预算条（context 用量，数据源见 6.3）。
- **验收标准**：逐条勾选，来源必须是 `acceptance[]`，不许模型临时加。
- **分工与裁定**：计划版本、`basis` 引用块、审计者裁定历史（pass/object + fix）。
- **证据台账**：`kind / ref / tip / runId`，tip 与当前 HEAD 不一致时标黄 `stale`。
- **团队快照**（适配器）：若 swarm/tower 在跑，只读展示其成员/任务，不复制操作。
- **Journal**：原始事件流，可过滤 blocked/stale。

### 5.6 与现有插件的关系（只读适配器，装了就聚合，没装就退化）

| 适配器 | 探测方式 | 读什么 | 写什么 |
|---|---|---|---|
| swarm | 目录存在 / 行 active | `<DSH_HOME>/storages/swarm-board/<id>.json`（v1 文档格式）＋公告板窗口 | 只读 |
| tower | `<git-common-dir>/dsh-tower/state.json`（schema v5） | missions/roster/reviews/findings | 只读 |
| context | `sessionProjections` 里有 `contextTimeline` | 当前请求 token 组成、压缩事件 | 只读 |
| 专家团 | `ctx.skills`/合作服务或 markdown 注册表 | 专家名册（给分派做候选） | 只读 |
| skills | `ctx.skills.list()` | 能力清单（分派时提示"该任务需要什么 skill"） | 只读 |
| hindsight | 配置开关，默认 **off** | — | 任务卡写入（本地文件，默认不云） |

适配器统一接口（内部，不对外）：
```ts
interface DeckAdapter {
  id: 'swarm'|'tower'|'context'|'agency'|'skills'|'memory'
  detect(): { available: boolean; version?: string }
  snapshot(sessionId: string): Promise<unknown | null>   // 纯读，失败返回 null 并标注
}
```

### 5.7 技术骨架（沿用你自己的成熟做法）

- 单包双半边：Host（Typert Remote 服务，**不开新 HTTP 路由**）+ Client。v0.1 只注册 `tool.call.toolview` 的聊天内卡片；`sidebar.right.pane.tab` 一页留到 v0.3 自用验证通过后再加。
- `engines.dsh: ^0.3.0-rc.3`；`cordis.patch.yml` 插一行；`locale/{en,zh}.json`；`icon.svg`。
- 从 `dsh-plugin-starter` 起步；写前审阅复用 `dsh-write-gate` 的 `tools/pre-execute` 经验。
- 工具注册沿用 `ctx.tools.register`；审计者子 agent 用 `ctx.subagents.startActivation`（`continuable`）。
- 权限：客户端只读 Remote；所有读取走 Host 侧会话授权，不新增匿名端点。

---

## 6. 里程碑与验收（评审后修订）

| 阶段 | 内容 | 验收 | 预估 |
|---|---|---|---|
| **第 0 步（零代码）** | 两周内用现成工具（todo_write + 手写任务卡 + 每次交付贴一条证据行）跑 3 个真实任务 | 两周后自己还在用 → 继续；没在用 → 直接砍掉本方案 | 0 |
| **v0.1** | `mission_start` / `mission_evidence` / `mission_status` + `/deck status` + 聊天内卡片 | 会话日志重建台账；stale 可辨；无独立面板 | 2–3 天 |
| **v0.2** | journal 落盘（0600、会话目录、脱敏）＋ 导出任务卡 | 权限位正确；脱敏规则有测试 | 2 天 |
| **v0.3** | 门禁（默认 off，仅 `/deck gate on` 显式开启；审计者 1 个、只读） | 无 basis 的 pass 被拒；裁定落日志 | 4–6 天 |
| **v0.4** | 只读适配器（context 先，swarm/tower 后；版本不符即显"不支持"） | 适配器缺失不报错；私有格式变更不静默失真 | 3–5 天 |
| **v0.5** | `/deck resume` + 记忆写回（本地优先） | 跨会话续接；默认不外发 | 3–4 天 |

单人完整版 **8–12 周**（原估 4–5 周偏乐观：子会话证据归集、并发追加、stale 监听 HEAD、上架与兼容矩阵都没算）。

---

## 7. 明确不做（反面清单）

- ❌ 不做 worktree / 合并门禁（那是 tower 的地盘，只读它的状态）。
- ❌ 不做插件安装与市场（那是 dshmarket 的地盘）。
- ❌ 不做加密远程（remote 的地盘）。
- ❌ 不 monkey-patch 官方服务（archive-manager 的做法脆弱，且与其它补丁互斥）。
- ❌ 不开匿名 HTTP 路由；不按 sessionId 跨会话读别人内容。
- ❌ 不新增第 4 套 spawn 协议；成员一律走 `ctx.subagents`。
- ❌ 不把 331 个专家塞进系统提示（按需召唤，专家卡只读头部）。
- ❌ **不与 goal / todo 争"任务状态"**：goal 管"要不要继续自动跑"，todo 管"下一步做什么"，任务舱只管"交付与证据"。三者分工写进插件详情页，避免同一屏出现两个"未完成"。
- ❌ **不同时开两套门禁**：swarm 的 `gate: plan` 与任务舱门禁不叠加；检测到 swarm 在跑，任务舱只做证据台账。

---

## 8. 风险与对策

| 风险 | 对策 |
|---|---|
| 与 tower 互斥（tower 模式会 deny subagent/goal/todo 等） | 适配器只读；检测到 tower 模式时任务舱只展示不干预，并在面板提示"由 Tower 接管" |
| swarm 只能用户启动 | 面板给一个"复制 `/swarm …` 到输入框"的动作，不假装能代启 |
| 平台 0.4 破坏性变更 | 严格 `engines.dsh`；把平台 API 收敛到一个 `platform/` 薄层，升级只改这一层 |
| 上下文成本（新工具 schema + 面板） | 3 个核心工具、描述精简；展示走聊天内卡片；缓存头部化 |
| 许可 | 只借鉴机制、重写实现；如确需引用代码，保留 MIT/Apache 署名；hindsight 无 license 字段，**不引用其代码** |
| 安全 | 复用平台鉴权；证据 tip 由受信执行器产生；不新增跨会话读；缓存 `0600` + 脱敏 |
| 缓存泄露（`~/.dsh` 可被同机进程/第三方插件读取） | 缓存只存验收标准摘要与证据引用，不存完整对话；路径与 secret 脱敏；提供"删除本机任务缓存"入口 |
| 适配器读私有格式（swarm/tower 无版本契约） | 每个适配器带 `formatVersion` 校验，不符即显示"不支持"并降级为空，不猜 |
| 权限与并发（多子会话同时追加） | 只在协调者会话写缓存；子会话证据通过返回值回到协调者，避免并发写 |

---

## 9. 备选方案（如果不想做 A）

- **B「专家蜂群」**：把 swarm 与专家团合体（专家卡当成员、调研概念卡取专家视角）。吸引力大，但要 fork/改 swarm，且启动权仍在用户 → 先做 A 的适配器，再评估。
- **C「工作台大脑」**：把自研 4 个插件（文件/Git/服务/写前审批）合成一个右侧栏工作台，加一张 context 数据卡。整合度高但新意低、要重写已发布插件，建议**不做合并，只做共享侧栏容器**。

---

## 10. 证据索引

- swarm：`lib/index.js:180`（无 swarm 报错）、`:1435`（命令是唯一创建点）、`:1518`（steer 协调者简报）、`:909/:933`（审计者固定简报）、`:2501-2660`（快照/停止路由鉴权）、`:4235`（模块级 store）。
- tower：`domain/shapes/index.js:39`（shape 注册表）、`app/merge.js:448`（`--no-ff` 合并）、`tools/verify.js:26`（验证白名单）、`domain/evidence-red.js:16`（red proof）、`host/acceptance.js:15/41-80`（人类接受）。
- context：`lib/index.js:24`（请求级快照）、`:31`（head-only 投影 `ver:37`）、`:25`（工具 schema 溯源）。
- market：`lib/types/registry.d.ts:112-122`（能力三态）、`sources.js:32-57`（来源绑定）、`routes.js:10171-10203`（drain）。
- agency：`lib/src-*.js:5049/5074`（frontmatter 懒加载）、`:5745`（runExpert）、`:1771`（内置团队）。
- skills-manager：`lib/index.js:413`（registerProvider）、`lib/core.js:4195-4270`（同名分组与 rank）、`:617-640`（realpath 校验）。
- archive-manager：`lib/workspace.js:439`（影子覆盖）、`lib/session-move.js:73-129`（zstd 首帧改写）。
- hindsight：`dist/dsh.js:20122`（pre-step 召回注入）、`:19726`（turn-stopping 写入）。
- remote：`protocol/dist/transport-upgrade.js`（热升级重排缓冲）、`p2p/dist/direct-preferred-race.js`（双路赛跑）。

---

## 11. 待你拍板

1. 先做**第 0 步零代码验证**（两周），还是直接开 v0.1？（建议先验证，成本 0）
2. 名字用 `dsh-mission-deck`（任务舱）还是你另有偏好？
3. v0.1 展示走**聊天内卡片**（建议），还是直接上右侧栏？
4. 门禁是否等到 v0.3 再说？（建议是；默认 `off`）

---

## 12. 对抗评审记录（原文摘要）

评审智能体（敌方视角）给的四条硬意见，已并入上文：

1. **痛点未证**：本机 `/swarm` 零次成功、公告板文件不存在，深度编排已落灰；下载量 709k（context）对 6.7k（swarm），说明需求在可观测性/成本，不在治理。→ 改成"先零代码验证两周"。
2. **重叠致命**：平台已有 goal（自动续跑）+ todo；tower 自带 commit 绑定；swarm 有 `gate: plan`。同一任务两处 tip、两套门禁、两个"未完成"。→ 加第 7 节的分工禁令；任务舱只做"交付与证据"。
3. **6 个工具是永久 schema 税**，门禁每次裁定 = 一次完整 spawn。→ 砍到 3 个核心工具，门禁推迟且默认关。
4. **4–5 周不现实**，8–12 周更真；低估项：子会话证据归集、并发追加、stale 监听 HEAD、上架与兼容矩阵。→ 里程碑与预估已改。
5. **安全**：缓存明文存用户原话/路径，同机第三方插件可读。→ `0600`、会话目录、脱敏、只读当前会话、缓存上限。

评审的"只留三个"建议（start 冻结验收 / evidence 受信 tip+stale / status 从日志重建）就是第 5.4 节的 v0.1 定义。

---

## 13. 「Swarm It」快闪版评估（2026-12-18 追加）

### 13.1 热度是真的

- xQc 12 月 8 日直播做 Roblox 游戏，提示词只有一句 **"SWARM IT"**，同时开 53+ 个 agent；随后怒吼"Fire everybody and close the chat"、要求删除整个 UE5 项目（"it's basically a virus"）。
- 中文圈已扩散：36kr《狂喷 AI 四十小时》、B 站手绘《Claude 用摩斯密码求救》都在讲这个梗。
- 社区已经把它工具化：xqcstack（swarm / cook / slop / cinema 四个 skill）、26 年 12 月的多个 swarm 插件。

### 13.2 但这是红海（同一天的市场快照）

DSH 市场里与蜂群/子代理相关的插件 **378 个**，其中编排类已有一批成熟玩家：

| 插件 | 星/下载 | 定位 |
|---|---|---|
| dsh-swarm-orchestrator | 18★ / 3030 | 角色化蜂群：架构师规划 + 多建造者 + 评审 + 证据合约 + 人审门 |
| dsh-kimicode-swarm | 8★ / 2326 | 自适应并发 + `/swarm` + 聊天内进度条 |
| dsh-swarm | 7★ / 1779 | 六种专职 agent 的严格阶段流水线 |
| dsh-punky-swarm | 3★ / 2843 | 引擎级质量门禁、崩溃断点续跑 |
| dsh-safe-swarm | 938 | MVCC/OCC 并发事务、AST 契约校验、战情大盘 |
| dsh-swarmbeat | 1459 | `/swarmit` 命令 + 共享板 + @唤醒 + 交接图回放 |
| **同名 project** | — | GitHub 已有 **两个叫 `swarm-it`** 的项目（Nicholas023 的 skill、christinezh00 的插件；后者已有 Eco/Balance/Turbo/XQC 四档、三候选拆分评分、动态并发、全局熔断） |

结论：**再做一个"能开更多 agent 的 swarm"= 第 17 名，没有胜算。** 蹭热度只能蹭到注意力，蹭不到留存。

### 13.3 取长补短后的空位：不是"更多蜂群"，是"可控的蜂群"

xQc 故事里真正让人焦虑的三件事，恰好是现有插件的弱项：

| 焦虑 | 现有插件 | 空位 |
|---|---|---|
| **按下之前不知道要花多少** | 大多是事后统计（subagent-cost / token-usage / rub-cost） | **发车前报价**：这次拆分预计多少 agent、多少 token、多少分钟、哪一档 |
| **跑飞了停不下来** | governor 限数量、muteki 有成本墙（CTF 场景） | **一键刹车 + 硬上限**（成员数 / 墙钟 / 花费），任意时刻生效 |
| **跑完不知道真交付了什么** | 证据合约只在重型编排里有 | **一张回执**：成员、耗时、花费、证据、冲突、未完成项 |

所以快闪版的定位是：**"SWARM IT，但带着刹车和账单"** —— 一个**发射台**，不是第 17 个编排器。已有 swarm-board / tower 就用它们跑（通过 `ctx.commands.execute("/swarm …")` 转交），没有就用原生 subagents 小规模扇出。

### 13.4 72 小时 MVP（可砍到 48 小时 alpha）

| 时段 | 交付 |
|---|---|
| H0–4 | 从 `dsh-plugin-starter` 起骨架；`conversation.input.left` 常驻 **SWARM IT** 按钮；Host 侧 4 个 Remote 方法（preview / launch / status / stop） |
| H4–12 | 预检：三个候选拆分（粗 / 均衡 / 细）+ 本地评分（成本 0.4 / 并行收益 0.35 / 风险 0.25，抄 christinezh00 的权重）+ **报价卡**（agent 数 × 估 token × 单价） |
| H12–24 | 两条发射路径：A 检测到 `dsh-swarm-board` → `ctx.commands.execute("/swarm …")`（**不 fork**，只当委托方）；B 没有 → 原生 `ctx.subagents.startActivation` 扇出 3–8 个，硬上限写在行配置里 |
| H24–36 | 状态：A 读 `<DSH_HOME>/storages/swarm-board/<id>.json`，B 读激活结果；面板只显示成员 / 当前工具 / 耗时 |
| H36–48 | 刹车：逐个 `ctx.subagents.interrupt`；A 路径追加 `/swarm stop`；墙钟超时自动刹车；花费上限 v1 先按"成员数 × 每成员 token 上限"折算 |
| H48–60 | 回执卡：成员、耗时、花费估算、证据（git sha / 文件指纹 / 测试回执）、冲突与未完成项；写进会话卡片 |
| H60–72 | zh/en、README（致敬梗但注明非官方）、截图、上架市场；发 x / B 站 / Reddit |

**v1 明确不做**：worktree 隔离、评审门禁、自己的公告板、多轮复盘、模型路由。这些是 tower / swarm-board / swarm-orchestrator 的地盘。

### 13.5 命名与法律风险（必须看）

- **不要**把 `xQc` 放进包名、描述或市场标题（人格权/暗示代言风险）；README 里一句"灵感来自 xQc 的 SWARM IT 直播"即可，并写明"非官方、无关联"。
- 包名用 scope 规避 npm 重名：`@jiyr0119/dsh-swarm-brake`（推荐，身份清晰）或 `@jiyr0119/dsh-swarm-it`（SEO 强，但与两个同名项目撞车）。
- UI 标语可以用 `SWARM IT`，命令建议 `/brake` 或 `/swarmit`（注意 `dsh-swarmbeat` 已占用 `/swarmit` 语义）。
- 不要做"辱骂 AI / rage prompt"预设：短期有梗，长期是品牌负债，且与"可控"定位自相矛盾。

### 13.6 我的建议（三选一）

| 选项 | 内容 | 适合 |
|---|---|---|
| **A. 快闪 + 并入**（推荐） | 72h 发 `dsh-swarm-brake` 抢窗口；它的预检 / 刹车 / 回执三件套一个月后原样并入任务舱 v0.2 | 想抓这波流量，又不想做一次性玩具 |
| B. 只做快闪 | 72h 发独立插件，后续随缘维护 | 只想试水、接受半衰期 |
| C. 不做 | 把"如何安全跑蜂群"写成配置指南发出去，导流到已发布的插件 | 时间不够、不想背维护 |

**判断**：热度真实但窗口只有 1–2 周；同名项目已有两个，硬碰名字必输；唯一能赢的角度是"别人卖更多 agent，你卖不失控"。若 72 小时内不能上架，建议直接转 C。
