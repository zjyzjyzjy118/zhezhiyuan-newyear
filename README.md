# 折纸鸢 · 元旦彩蛋

**在线地址：[https://zhezhiyuan.dpdns.org/](https://zhezhiyuan.dpdns.org/)**

源码仓库：[zjyzjyzjy118/zhezhiyuan-newyear](https://github.com/zjyzjyzjy118/zhezhiyuan-newyear)

一封会飞的元旦来信：折纸鸢掠过星空，在烟花里化作落款，最后亮出——

> **zjy / 折纸鸢 / Zephyr_JY**
>
> **祝你元旦快乐，新年天天开心**

![折纸鸢 · 元旦彩蛋页面预览](preview.jpg)

## 直接打开

双击 [index.html](index.html) 即可。整个页面是纯静态的：不用安装、不用构建、不用联网，也没有外部字体、统计脚本或追踪代码。

现在已经托管在 GitHub Pages，并绑定自定义域名。想换地方时，把整个文件夹原样上传到任意静态托管即可。页面已配置 `og-cover.jpg` 作为 Open Graph / X 分享封面（微信内直接转发链接时不一定会采用）。

## 彩蛋怎么玩

1. 点 **拆开彩蛋**：纸鸢起飞、划过夜空，撞进烟花里揭晓祝福。完整动画约 5 秒；等不及可以点底部的「跳过动画」或按 `Esc`。
2. 揭晓之后：
   - 点 **再放一朵烟花**，或点击夜空任意空白处，都会升起一朵新烟花。
   - **点一下署名行**，或依次按下 `Z`、`J`、`Y`，解锁第二层隐藏彩蛋。
   - 右上角可开关声音、重播；点左上角标志回到开头。
3. 手机、平板、横屏手机都已适配；系统开启「减少动态效果」时，会跳过飞行直接展示内容。

音效由 Web Audio 实时合成（一阵风、几声钟音和远处的烟花声），没有音频文件，默认开启，可随时关闭。浏览器需要一次点击才能播放声音，所以声音会从「拆开彩蛋」那一下开始。

## 文件结构

```text
zephyr-new-year/
├─ index.html              页面结构与全部文案
├─ css/
│  └─ styles.css           夜空、折纸鸢、排版、动画与响应式
├─ js/
│  └─ app.js               星点、飞行、烟花、音效与交互逻辑
├─ assets/
│  ├─ favicon.svg           站点图标
│  └─ og-cover.jpg          1200×630 分享封面
├─ preview.jpg             1440×900 页面预览
└─ README.md               本说明
```

## 想改成自己的内容

- **署名与祝福**：改 [index.html](index.html) 里 `#signatureTrigger` 的三个 `.sig` 文本，以及 `#wishTitle` 里的文字（同时记得改 `aria-label`）。隐藏彩蛋文案在 `js/app.js` 的 `SECRET_TEXT` 和 `SECRET_SIGN`。
- **年份**：页面会自动显示「即将到来的元旦」。例如 12 月 31 日打开时显示下一年，1 月 1 日显示当年；想固定年份可直接改 HTML 中的默认值和 `getNewYear()`。
- **配色与字体大小**：在 `css/styles.css` 顶部的 `:root` 变量和各个 `clamp()` 里调整。
- **去掉隐藏彩蛋提示**：删除 `.wish-keyhint`，或移除 `js/app.js` 里 `signatureTrigger` 的点击和 `keydown` 监听。

## 已验证

用无头 Edge 实际打开并走完了完整流程：

- 1440×900 桌面：完整飞行 → 揭晓 → 点烟花 → 署名彩蛋 → `Z J Y` → 声音开关 → 重播 / 跳过 → 返回首页。
- 390×844 手机（DPR 2）：触屏开始、完整动画、竖向不溢出、无横向滚动、署名点击。
- 768×1024 平板、844×390 横屏手机：完整落在视口内。
- `prefers-reduced-motion`：跳过飞行，直接显示最终祝福。
- 直接双击 `file://` 打开：可正常开始动画。
- 运行期间无控制台报错、无失败的外部请求。

建议使用较新的 Chrome、Edge、Safari 或 Firefox。
