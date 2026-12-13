# 4.4.6 发布说明（2026-12-13）

## 结论

4.4.6 把 4.4.5 的工具步 seed 热修正式发布：工具步 seed 不再裸追加，而是与首轮共用同一个闭合示例框。除工具步 seed 形态与顺序外，不改 `seed.txt`、`targetRules`、`contentFillScope`、`toolStepSeedPlacement` 与 4.4.4 的缓存前缀逻辑。

## 本版内容

### 1. 工具步 seed 改为整框

- `appendToolStepReasoning()` 现在接收 `toolStepOrientationSeed()` 生成的闭合示例块：
  `【 + 英文标注 + "\n" + raw seed + "\n\n" + 结束语 + 】`
- continue 由追加步骤放到最后一行，不再把 raw seed 直接拼在 `reasoning_content` 末尾。
- 去重键从“当前 seed 头”改为 `SEED_HEAD`（`seed.txt` 原始头部），同一请求里已有的旧裸 seed 不会让新框被跳过。

### 2. 去掉同一 turn 的二次 seed

- `fillAssistantContent()` 发现该 assistant 的 reasoning 已经带 seed 时，直接把同一份文本镜像进 content，不再前置第二个定向头。
- 修复旧输出里 content 末尾又出现一条裸 seed、且 continue 排在自身 reasoning 之前的问题。

### 3. 顺序固定

```text
自身 reasoning → anchor → 当前 todo/上下文占用 → 【标注 + raw seed + 结束语】 → continue
```

- 空 content 的工具步回合，`content` 与 `reasoning_content` 同文。
- seed 与开框各只出现一次。
- 已有可见正文默认保留（`stripToolCallContent: false`）。

### 4. 压缩后 seed 同样整框

- `anchorAfterCompaction()` 的调用方改为传定向块。
- `seedOrientation: off` 保持旧的裸 seed 字节行为。

### 5. 承重件不变

- `seed.txt` 原文未改（1,365 B，SHA-256 `d5ffda…`）。
- `normalizeReasoningChannelMessages`、`isSeed` / `hasSeedAfter`、4.4.4 的 `orderContextsBeforeFirstResponse()` 缓存前缀冻结均未改。
- `contentFillScope: task`、`toolStepSeedPlacement: assistant`、`toolStepReasoning: anchor-seed`、`toolStepReseed: true` 不变。

### 6. 测试与 live 证据

- 15 个套件全绿（14 个非 package + `tests/package.test.mjs`）。
- live A/B（2026-12-07，`mo` / `deepseek-v4.1-flash-1017` / effort `max`）：
  - B 臂（热修）`tools/verify-weneed-toolstep-wire.mjs` exit 0，6 个 tool-step 请求行全部 PASS：`seedCopies content=1 reasoning=1`、`frames=1`、`content===reasoning=true`、`continueLast=true`。
  - A 臂（旧 4.4.5）exit 1，9/9 FAIL：`content !== reasoning`、content 2 份 seed、reasoning 无框、continue 不在最后。
- 取证方式：live 的 `debugTap` 未捕获 intercept 路径请求，改用插件自带 `wireDump`，再用 `tools/wireDump-to-debug.mjs` 转成 verifier 输入。

## 产物指纹

- `index.js`：97,351 B，SHA-256 `69fca730757d53612306949c7212d94b9520a22068710fbcfd9f677ae1e5fd57`
- `seed.txt`：1,365 B，SHA-256 `d5ffda5727b3cd02ae89c92df4dfb8527f1778d844541e9f0894197e3a6a05c7`
- `dsh-we-need-plugin-4.4.6.tgz`：65,793 B，12 文件
  - SHA-256：`b32fec6e2ef360e3419eb30e4eb0d5da65b7a1f143db676003282b1185fb0ead`
  - integrity：`sha512-2KhLj6agV1Lb3…n7o9sNFoB6NxA==`（完整值见 npm 输出）
- 两次独立 `npm pack` 字节一致（同一 SHA-256）。

## 回滚

- 4.4.5 原始树备份：`backups/github-v4.4.5-original-20261213/`（40 文件，index `c924ffdb…`）
- 4.4.5 热修树备份：`backups/github-v4.4.5-hotfix-before-4.4.6-20261213/`（40 文件，index `460fc440…`）
- 线上 `v4.4.5` tag/Release 保留不删；本次只新增 `v4.4.6` 并整树替换 `main`。

## 已知边界

- live A/B 是单任务、短探针；B 的寄存器计数更高但工具步/输出也更多，不能当作单因果或广泛统计证明。
- 本版只改工具步 seed 形态与顺序，不声称改善缓存。
- 不同中转/提供方是否回传 reasoning 不受本插件控制；`reasoning_content` 为空属于上游行为。
