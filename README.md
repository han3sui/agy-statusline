# agy-statusline

[Antigravity CLI (`agy`)](https://antigravity.google/) 自定义底部状态栏插件，支持在命令行底部实时展示：

- **运行状态**：`READY` / `WORKING` / `TOOL` / `REVIEW` / `ERROR`
- **当前模型 & 思考强度**：自动显示模型名称与 Effort 级别
- **执行模式 / 工作区 / Git 分支**：零子进程直读 `.git/HEAD`，支持普通仓库与 worktree
- **上下文窗口进度条**：10 格精细进度条 + 占用百分比 + token 估算（按负载自动青/黄/红预警）
- **剩余配额 & 重置倒计时**：自动跟随当前模型筛选对应配额桶（Gemini 模型显示 Gemini 配额，第三方模型显示 `3p`/Claude/GPT 配额），优先展示短周期（`5h`）与周额度，支持绿/黄/红分级预警与 `↻XdYh` 倒计时
- **按需附加指标**：估算费用（USD）、子代理数、后台任务数、Artifact 数、Sandbox 标识
- **终端宽度自适应**：宽屏两行带边框，窄屏（`<76` 列）自动切换紧凑布局

## 效果预览

```text
╭─ ● READY │ Gemini 4 Neon (High) │ auto │ my-project (main) │ Pro
╰─ Ctx █▓········ 18% (192k/1.0M) │ Quota █████▒ 94% (↻6d11h) │ ~$0.42
```

## 标准安装（跨 Windows / macOS / Linux）

前置要求：已安装 `agy` 和 Node.js（v18+）。

### 1. 安装插件包

```bash
agy plugin install https://github.com/han3sui/agy-statusline
```

### 2. 启用底部状态栏

安装后执行插件内置的配置脚本（自动写入 `~/.gemini/antigravity-cli/settings.json`，保留你原有的全部设置）：

**Windows (PowerShell / CMD):**
```powershell
node "$HOME/.gemini/config/plugins/agy-statusline/skills/agy-statusline/scripts/setup.mjs"
```

**macOS / Linux:**
```bash
node ~/.gemini/config/plugins/agy-statusline/skills/agy-statusline/scripts/setup.mjs
```

> 也可以在 `agy` 对话框中直接输入 `/agy-statusline` 或说“帮我启用 agy-statusline 状态栏”，Agent 会自动执行配置。

### 可选参数

```bash
# 与 agy 默认状态栏叠加显示（不替换默认栏）
node ~/.gemini/config/plugins/agy-statusline/skills/agy-statusline/scripts/setup.mjs --stack

# 移除 settings.json 中的 statusLine 配置
node ~/.gemini/config/plugins/agy-statusline/skills/agy-statusline/scripts/setup.mjs --uninstall
```

在 `agy` TUI 中也可随时使用内置命令切换：
- `/statusline on`：启用自定义状态栏
- `/statusline off`：临时切回默认状态栏
- `/statusline delete`：清除自定义配置

## License

MIT
