# 奥利奥长猫

[在线试玩](https://zixinlianhua.github.io/oreo-long-cat-stacker/) · [下载单文件 HTML](https://github.com/zixinlianhua/oreo-long-cat-stacker/releases/latest/download/oreo-long-cat.html) · [素材署名](CREDITS.md)

从草地出发，帮长猫把饼干和奶油一路叠到宇宙。叠得越高，猫就越长，名字也会跟着变。结束后可以保存整只长猫的海报。

## 怎么玩

- 点击画面或按空格放下饼干。瞄准两只猫爪的中间，连续正中可以连击。
- 放下之前，按 E、鼠标右键或点「翻面」。黑饼干碰在一起容易滑，奶油能粘住饼干，叠太多又会晃。
- 全家桶模式可以翻转组合块，纯粹 O/RE 模式则逐片拼出自己的配方。

下载后用浏览器打开 oreo-long-cat.html 即可离线游玩。游戏无需登录，最高纪录保存在浏览器本地，离线文件和在线版的纪录可能不互通。

## 本地开发

使用 Node.js 22 或更高版本，在仓库根目录运行：

```sh
npm ci
npm run dev
```

运行 `npm run build` 检查类型，构建 dist 目录并生成 `docs/index.html`。后者同时用于 GitHub Pages 和离线下载，可单独复制。修改源码后请重新构建。

## 制作、灵感与素材

- **制作**：本项目主要由 **猫猫大人（Gemini Neon）** 制作，**Astra** 细化打磨与打包发布。
- **灵感**：来自 Gemini哈基米在运营喵 的 [《基基基基米桌宠开源分享喵！》](https://www.bilibili.com/video/BV1U7Sxz8E3V/) 和 [HachiPet 桌宠](https://github.com/Hajimi0721owo/HachiPet)。最初的「长长长长基米」梗图作者尚未确认，欢迎在 Issues 提供原帖线索。

角色原案 [@ZipZipPipe](https://space.bilibili.com/4168597)。Hajimi0721owo 与 HachiPet 贡献者改编的两张长猫立绘及本作对其进行的美术改编遵循 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)。本作是免费非商业同人游戏，详细修改和许可范围见 [CREDITS.md](CREDITS.md)。
