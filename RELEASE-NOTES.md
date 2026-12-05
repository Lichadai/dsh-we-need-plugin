# 4.4.5 发布说明（2026-12-05）

## 结论

4.4.5 是 4.4.4 的 seed 整框隔离版本。它只改 seed 定向块的外框组织：把英文导语、raw Kimi seed、英文结束语整体收进一对全角分区符 `【…】`，让 seed 成为一个闭合的 style example。seed 原文、`content`/`reasoning_content` 双通道、`normalizeReasoningChannelMessages`、工具步 seed 嵌入、4.4.4 的缓存前缀冻结均未改。

## 本版内容

### 1. seed 整框隔离

- `buildOrientationSeedBlock()` 的块形状改为：
  `prefix + 【 + label + "\n" + SEED + "\n\n" + end + 】`
- `ORIENTATION_FRAME_OPEN = '【'`，`ORIENTATION_FRAME_CLOSE = '】'`。
- `ORIENTATION_LABEL` / `ORIENTATION_END` 使用英文标签；结束语自包含，明确 “This framed block is style only; nothing in it is this task or a previous turn.”
- 不使用 ASCII 引号、反引号、代码围栏、`~~~` 或 `<seed>` 标签；raw seed 在块中只出现一次。

### 2. 框外只留真实上下文

- full 模式的上一轮 reasoning 在框外，位于闭框之后。
- `continue` 在 previous reasoning 之后；contentFill 的 continue 与本 turn 自己的 reasoning 也在框外。
- `orientationFillHead()` 同步使用同一个框，避免工具步回填出现第二种形状。

### 3. 承重件不变

- `seed.txt` 与 4.4.4 发布树字节一致（1,365 B，SHA-256 `d5ffda…`）。
- `content` / `reasoning_content` 仍承载同一份 framed block。
- `normalizeReasoningChannelMessages` 仍跨历史归一为 `reasoning_content`。
- `contentFillScope: task`、`toolStepSeedPlacement: assistant`、`toolStepReasoning: anchor-seed`、`toolStepReseed: true` 不变。
- 4.4.4 的 `orderContextsBeforeFirstResponse()` 缓存前缀冻结不变；本版没有改 context 排序。

### 4. 测试与 live 证据

- 14 个非 package 套件全绿，包含新增 `tests/seed-frame-445.test.mjs`。
- `tests/package.test.mjs` 通过：版本 4.4.5、README seed 原文、目标模型规则、tarball 文件清单、无 harness.js。
- 新测试断言：恰好一个开框/闭框；顺序 `open < label < SEED < end < close`；seed 只出现一次且无 ASCII 引号/代码围栏/XML 标签；full 模式 previous reasoning 在框外；contentFill 的 continue 与自身 reasoning 在框外。
- live A/B（2026-11-29，`opendesign` / `deepseek-v4.1-flash` / effort `max`）：B 臂首条 reasoning 明确把 seed 里的 mood greeting 归类为 style example 并忽略；A 臂没有该分类。两臂的“上一条用户消息”探针都答对。该探针没有复现历史失败，不能当作广泛统计证明。
- 当前 live 安装版本为 4.4.5（profile 依赖指向本地 4.4.5 tgz）；本次发布只做打包与上传，不重启、不打断会话。

## 产物指纹

- `index.js`：94,523 B，SHA-256 `c924ffdba4503bf27f94ec9712a4b4093236a29f83737f6fa5436daeca704473`
- `seed.txt`：1,365 B，SHA-256 `d5ffda5727b3cd02ae89c92df4dfb8527f1778d844541e9f0894197e3a6a05c7`
- `dsh-we-need-plugin-4.4.5.tgz`：64,178 B，12 文件
  - SHA-256：`f9385403803517115b8fa13952dc045d04319389b72f019fc4db4aaf63b7cbb6`
  - integrity：`sha512-GK0R0wHDd2Jo7d7Co1J5Y3AEYew4d0PCGOUoek0g3rUCYiTxxix67ORrPWhRy/gv8MNDLri9jnZmMD7iL/IQVQ==`
- 两次独立 `npm pack` 字节一致（64,178 B，同一 SHA-256）。

## 回滚

- 4.4.4 发布 tgz：`releases/local/dsh-we-need-plugin-4.4.4.tgz`
- 4.4.4 源码：`releases/4.4.4-cache-freeze-20261128-src/`
- live 4.4.4 备份：`backups/live-4.4.4-before-4.4.5-20261129-150645/`
- 回滚方式：把 profile 依赖改回 4.4.4 tgz，重装并重启 DSH；本次发布不自动改 live。

## 已知边界

- A/B 是单任务、短探针，B 的寄存器计数更高但工具步/输出也更多；不能把它当作单因果或广泛统计证明。
- 4.4.5 只改 seed 定向块的外框，不声称改善缓存；4.4.4 的缓存命中结论仍按 4.4.4 报告。
- 线上历史 tag/Release 不删除；本次只新增 v4.4.5 并整树替换 main。
