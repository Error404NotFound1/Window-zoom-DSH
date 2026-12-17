# Interface zoom / 界面缩放

Scales all in-page DeepSeek Harness content like browser or display zoom, with a brief on-screen level indicator.

将 DeepSeek Harness 页面内的内容按比例缩放，效果类似浏览器或系统显示缩放，并在缩放时短暂显示当前百分比。

## Installation / 安装

Clone this repository, then in DeepSeek Harness open **Plugins** > **Add plugin** and choose the cloned directory. Enable the plugin if it is not enabled automatically.

```bash
git clone https://github.com/Error404NotFound1/Window-zoom-DSH.git
```

克隆本仓库，然后在 DeepSeek Harness 中打开 **Plugins（插件）** > **Add plugin（添加插件）**，选择克隆后的目录；如果插件未自动启用，请手动启用。

## Usage / 使用

- macOS: `Cmd+↑` zoom in, `Cmd+↓` zoom out, `Cmd+0` reset to 100%.
- Windows/Linux: `Ctrl+↑`, `Ctrl+↓`, `Ctrl+0`.
- Preset levels: 50%, 67%, 75%, 80%, 90%, 100%, 110%, 125%, 150%, 175%, 200%. Hold a shortcut to step through the levels.
- A brief indicator near the top of the page shows the current level, including when a limit is reached.
- The chosen level is saved and restored the next time the plugin loads.
- Zoom is keyboard-only; the shortcuts are fixed and cannot be remapped.

- macOS：`Cmd+↑` 放大、`Cmd+↓` 缩小、`Cmd+0` 重置为 100%。
- Windows/Linux：`Ctrl+↑`、`Ctrl+↓`、`Ctrl+0`。
- 预设档位：50%、67%、75%、80%、90%、100%、110%、125%、150%、175%、200%；按住快捷键可连续切换。
- 页面顶部会短暂显示当前百分比，到达缩放边界时也会提示。
- 缩放比例会自动保存，并在插件下次加载时恢复。
- 缩放只能通过键盘调整；快捷键固定、不可重新绑定。

## Behavior / 行为

All in-page DSH content is scaled proportionally, including page-rendered dialogs, menus, overlays, and side-docked plugin panels. The shortcuts are reserved application-wide, so they also work when a text field has focus. This means `Cmd+↑`/`Cmd+↓` take precedence over moving the caret in a text field.

页面内的所有 DSH 内容会等比缩放，包括页面内渲染的对话框、菜单、浮层，以及停靠在侧边的插件面板。快捷键在应用内全局生效，输入框获得焦点时也可使用；因此 `Cmd+↑`/`Cmd+↓` 会优先于输入框内的光标移动。

When zoom makes the effective viewport too narrow, DSH may temporarily collapse its right sidebar (for example, the `dsh-context` panel). The plugin remembers that the sidebar was open and restores it automatically once the effective viewport is wide enough again.

当缩放导致有效视口过窄时，DSH 可能临时收起右侧栏（例如 `dsh-context` 面板）。插件会记住侧栏原本处于打开状态，并在有效视口重新变宽后自动恢复。

## Limitations / 限制

This is page-level CSS zoom, not native browser or display zoom. It does not affect OS-native UI (the window title bar, native menus, and file dialogs) or content hosted in separate web views. CSS viewport units (`vw`, `vh`, `dvh`) and CSS media queries still use the physical window size, so some responsive or viewport-sized components may not reflow exactly as they would under native zoom. In a browser-hosted DSH Web UI, browser-reserved zoom shortcuts (such as Cmd/Ctrl+0) may take precedence; the DSH desktop app is the primary target.

这不是浏览器原生缩放或系统显示缩放，而是页面级 CSS 缩放。它不会影响系统原生界面（窗口标题栏、原生菜单、文件对话框）或由独立 WebView 承载的内容。CSS 视口单位和媒体查询仍按物理窗口尺寸计算，因此部分响应式组件或依赖视口尺寸的组件可能与原生缩放表现略有差异。在浏览器中打开的 DSH Web 界面里，浏览器保留的缩放快捷键（如 Cmd/Ctrl+0）可能优先生效；本插件主要面向 DSH 桌面应用。

Disable the plugin to remove the zoom immediately; the saved preference is kept for the next time it is enabled.

停用插件会立即移除缩放效果，已保存的比例会保留，重新启用时继续使用。
