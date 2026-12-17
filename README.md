# <img src="./app/icon.svg" alt="" width="30" height="30" align="absmiddle" /> Birthday Cards · 生日信

> 挑一张 3D 雕塑浮雕烫金纸艺贺卡，写下祝福、贴上贴纸、谱一段八音盒旋律，再亲手装进信封压上立体火漆，用一条极短的私密链接把心意寄给重要的人。

**在线体验**：https://linjueze.github.io/3d-birthday-cards/

<p align="center">
  <img src="./docs/screenshots/gallery.jpg" alt="Birthday Cards 3D 封面展台预览" width="100%" />
</p>

---

## 7 款 3D 烫金纸艺封面画廊

<table>
  <tr>
    <td align="center" width="14%">
      <img src="./public/assets/cards/candlelight-cake/base.webp" alt="烛光蛋糕" width="120" /><br />
      <strong>烛光蛋糕</strong><br /><sub>Candlelight Cake</sub>
    </td>
    <td align="center" width="14%">
      <img src="./public/assets/cards/starry-wish/base.webp" alt="星月许愿" width="120" /><br />
      <strong>星月许愿</strong><br /><sub>Starry Wish</sub>
    </td>
    <td align="center" width="14%">
      <img src="./public/assets/cards/bloom-garden/base.webp" alt="花束花园" width="120" /><br />
      <strong>花束花园</strong><br /><sub>Bloom Garden</sub>
    </td>
    <td align="center" width="14%">
      <img src="./public/assets/cards/confetti-atelier/base.webp" alt="礼盒派对" width="120" /><br />
      <strong>礼盒派对</strong><br /><sub>Confetti Atelier</sub>
    </td>
    <td align="center" width="14%">
      <img src="./public/assets/cards/sakura-mail/base.webp" alt="樱花来信" width="120" /><br />
      <strong>樱花来信</strong><br /><sub>Sakura Post</sub>
    </td>
    <td align="center" width="14%">
      <img src="./public/assets/cards/teddy-birthday/base.webp" alt="奶油小熊" width="120" /><br />
      <strong>奶油小熊</strong><br /><sub>Teddy's Birthday</sub>
    </td>
    <td align="center" width="14%">
      <img src="./public/assets/cards/atelier-tea/base.webp" alt="森系茶会" width="120" /><br />
      <strong>森系茶会</strong><br /><sub>Atelier Tea Party</sub>
    </td>
  </tr>
</table>

## 界面预览

<table>
  <tr>
    <td align="center" width="66%">
      <img src="./docs/screenshots/editor.jpg" alt="桌面端 3D 贺卡工作台" width="100%" /><br />
      <sub>桌面端手作书桌工作台（双页展开、贴纸拖拽、深邃墨水与字体切换）</sub>
    </td>
    <td align="center" width="34%" rowspan="2">
      <img src="./docs/screenshots/mobile-letter.jpg" alt="手机端拆信阅读页" width="100%" /><br />
      <sub>手机端双页拆信阅读（左页透明水彩扉页、八音盒播放与纪念图导出）</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="66%">
      <img src="./docs/screenshots/envelope.jpg" alt="3D 雕塑火漆信封拆封" width="100%" /><br />
      <sub>收件拆封仪式（3D 雕塑感火漆印章、飘浮金粉与一键破封展开）</sub>
    </td>
  </tr>
</table>

---

## 核心特性

### 1. 七款 3D 雕塑浮雕烫金封面 & 工作室展台
采用 Three.js 实时渲染立体纸卡折页、多层凹凸浮雕贴图（`base` / `relief` / `foil` / `height`）、**鎏金书口切边（Gilded Edges）**、**金属限定工作室 IBL 环境反射**与 GLSL 流动烫金扫光；其中樱花来信、奶油小熊与森系茶会进一步引入 **`lib/cover-relief.ts` 144×192 程序化体积浮雕雕塑网格**与拱门阴影盒景深，并为 7 款封面配备专属多深度 3D 微动效与左内页透明水彩扉页插画：

| 主题 | 英文名 | 视觉与专属 3D 微动效 |
| --- | --- | --- |
| **烛光蛋糕** | Candlelight Cake | 香草草莓奶油蛋糕、三支摇曳烛火与上升金星 |
| **星月许愿** | Starry Wish | 午夜靛蓝星空、金月吊坠轻摆与划过流星 |
| **花束花园** | Bloom Garden | 复古植物花环、飘落玫瑰花瓣与金色花粉微光 |
| **礼盒派对** | Confetti Atelier | 酒红气球礼盒、飘落香槟金彩带与气球高光呼吸 |
| **樱花来信** | Sakura Post | 144×192 立体浮雕粉樱情书、飘落樱瓣与双蝶金粉微闪 |
| **奶油小熊** | Teddy's Birthday | 体积浮雕派对帽小熊、锚定杯糕烛芯的摇曳烛火与鎏金爱心气球 |
| **森系茶会** | Atelier Tea Party | 立体骨瓷花茶、马卡龙、仙女棒火花闪烁与袅袅星光热气 |

- **阳光工作室展台**：支持对称 5 卡 3D 扇形展台、物理阻尼拖拽惯性、鼠标追踪暖光聚光灯、主题自适应环境光晕、双击/滚轮/双指缩放细节、手机端陀螺仪微倾视差，以及键盘快捷键（`←` / `→` 切卡、`Space` 翻开/合上贺卡）。
- **一键「体验收信拆封」与精选内页**：首页翻开任意一张贺卡即可即时预览对应的精选纸材、墨水与贴纸搭配；顶栏支持一键进入当前主题的完整收件拆封演示，并内置全局音效开关与火漆烛火 SVG 品牌标识。
- **加载与交互**：首页先显示内联封面。脚本加载期间点过的翻开、切卡和体验拆信会在页面就绪后执行，选好封面也可以直接进入制作页。优先加载当前贺卡的完整贴图，停留在展台时再逐步补齐两侧可见的封面。
- **3D 渲染**：支持的浏览器使用 Web Worker 和 OffscreenCanvas 绘制 Three.js 场景。独立线程不可用时改由页面绘制同一套模型。没有 WebGL 时仍可在 CSS 纸卡和信封上操作。文字使用页面字体绘制，贴纸单独更新。

### 2. 手作书桌式 3D 编辑器（桌面 & 手机双端优化）
- **纸材、墨水与字体**：冷压水彩纸 / 复古牛皮纸 / 星闪珠光卡纸（牛皮纸仅作用于内页与封底，确保封面发色纯净）；经过阅读对比度精调的 4 款钢笔墨水（典雅咖棕 / 酒红莓果 / 午夜黛蓝 / 松林墨绿）；中文手写 / 英文手写 / 典雅宋体 3 套随包字体。
- **左页寄语与祝福语库**：支持自定义左内页寄语（自动适配中英文排版）及按「挚友闺蜜 / 恋人爱人 / 家人长辈 / 优雅通用」分类的一键祝福语。
- **贴纸与一键灵感魔棒**：12 款复古模切贴纸（支持拖拽、缩放、旋转与悬浮快捷操作条），以及 7 套完整封面 + 纸材 + 墨水 + 火漆 + 贴纸搭配一键套用。
- **手机端画布优先体验**：自适应底部抽屉、可视视口锁定（软键盘弹出不压扁 3D 贺卡）、草稿自动保存在本机 `localStorage`。

### 3. 工作室级 Web Audio 拟真音效、八音盒 & 3D 雕塑火漆
- **单例 Web Audio 拟真声学引擎（`lib/sfx.ts`）**：常驻单例 `AudioContext`、软拐点母线动态压缩器（多音叠加不削波）与 340ms 纸艺工作室空间混响；全面调校 dBFS 响度与拟真 Foley 音效——翻开/合上贺卡触发 **鎏金竖琴滑音（Gilded Harp Gliss）**，切换封面/纸张/抽屉触发 **磁吸搭扣触感音（Magnetic Clasp）**，并配有 12 款贴纸独立拟音与连续压印封蜡声学反馈。
- **多模式背景音乐**：
  - 3 首内置 Web Audio 八音盒旋律（生日快乐 / 晚安星河 / 浪漫卡农），零流量直放；
  - **9 键迷你钢琴编曲器**：支持点按试听、自编简谱旋律并随短链接一起分享；
  - 支持填入外部音频直链（HTTP/HTTPS）。
- **4 款 3D 雕塑火漆印章**：酒红玫瑰、鎏金星月、松绿橄榄、奶油爱心；跨设备统一矢量浮雕纹样，长按压印时靶点稳固不漂移；收件人点击碎裂火漆拆封后默认保持完整的**双页展开阅读视角**，可按需点击「放大读字」或切换纯文字版。
- **定时开启与本地寄件预览**：支持「立即开启」、「生日零点」或「自选日期时间」。在保留该信寄件记录的原浏览器中，打开收件链接可点「寄件人预览」，从生成页或寄件箱点「预览」可直接试拆。预览不会改变开封时间。静态站点按设备时间倒计时，不提供服务端加密锁。

### 4. 纯静态极短链接 & 双模式高清纪念图
- **零后端极短分享链接（`/l/?c=...`）**：采用自研二进制位打包 + Deflate 压缩（v3 协议 `4.`/`5.`，向后兼容 `2.`/`3.` 及旧版 JSON `z.`/`u.`），所有内容编码在链接中，不依赖数据库或服务器存储，可直接部署在 GitHub Pages。
- **双模式高清纪念图导出**：支持一键生成 **横版双页明信片（1720×1200）** 与 **9:16 竖版海报（1080×1920）**，适配微信/朋友圈长按保存。
- **本机寄件箱（`/outbox`）**：自动记录本机生成过的生日信，支持随时复制短链接、试拆预览（含定时信）或二次确认移除。

---

## 本地开发与构建

需要 Node.js 20.9 或更高版本。

```bash
npm ci
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)。

常用命令：

```bash
# TypeScript 类型检查
npm run typecheck

# 静态导出构建（GitHub Pages 子路径）
NEXT_PUBLIC_BASE_PATH=/3d-birthday-cards npm run build

# 使用已安装的 Chrome 测试上一步生成的 out/，无需启动本地服务
npm run test:interactions
```

交互测试会暂停首页脚本并模拟触屏点击，检查首次翻开、选封面后直接制作、Worker 不可用和 WebGL 不可用四种情况。也可以用 `npm run test:interactions -- https://linjueze.github.io/3d-birthday-cards/` 检查线上版本。测试使用独立的浏览器上下文。

首页的常用字形保存在 `app/fonts/`，编辑和收信时再按需加载完整的手写体与宋体。修改预设文案后，可用安装了 `fonttools[woff]` 的 Python 环境执行 `python scripts/subset-fonts.py` 更新字形。普通构建只需 Node.js。

## 部署说明

项目已配置 `output: "export"` 纯静态导出与 `.github/workflows/deploy-pages.yml` 工作流。推送至 `main` 分支后会自动构建并部署到 GitHub Pages。

## 目录结构

```text
app/
  icon.svg                 # 火漆烛火（Wax Seal Flame）品牌 SVG 图标
  page.tsx                 # 3D 封面展台首页
  editor/page.tsx          # 贺卡制作与封缄工作室
  l/page.tsx               # 极短链接拆信页（兼容 /letter）
  outbox/page.tsx          # 本机寄件箱
components/
  CardScene.tsx            # Three.js / CSS 3D 舞台交互容器与拖拽惯性
  Gallery.tsx              # 7 主题扇形展台、聚光灯氛围与一键拆封体验
  Editor.tsx               # 书桌式编辑器与火漆封缄流程
  LetterReader.tsx         # 收件人破封、双页阅读、定时预览与纪念图导出
  OutboxView.tsx           # 本机寄件箱管理
  Shared.tsx               # 统一品牌徽标、音频播放钩子与轻量提示
  Thumbnails.tsx           # 封面缩略图与统一火漆印章纹样图标
lib/
  cards.ts                 # 7 款主题、纸材、墨水、贴纸、火漆与灵感配置
  art.ts / art-covers.ts   # Canvas2D 内页排版、纪念图导出与贴图版本加载
  cover-previews.ts        # 0ms 首帧内联 WebP 预览
  cover-relief.ts          # 144×192 程序化体积浮雕曲面与气球鎏金合成
  scene-model.ts           # 3D 贺卡折页、鎏金切边、金属 IBL 与雕塑火漆建模
  scene-stage.ts           # 浏览器事件、页面坐标换算与渲染方式切换
  scene-layout.ts          # 展台布局、手势坐标与渲染消息类型
  scene-prints.ts          # 当前封面优先加载、内页按需重绘
  scene-worker.ts          # 独立渲染线程入口
  scene-renderer.ts        # Three.js 舞台、翻页与信封动画、相机和阻尼惯性
  scene-fx.ts              # GLSL 烫金扫光与 7 主题专属多深度 3D 微动效
  sfx.ts                   # 单例 Web Audio 工作室混响引擎、Foley 拟音与八音盒
  share-codec.ts           # 极短链接二进制 v3/v2/v1 编解码与本地寄件箱存储
public/assets/cards/       # 7 款主题的 PBR 封面与透明 RGBA 内页 WebP 资源
docs/screenshots/          # README 展示截图
```

---

## 致谢 · Inspiration

本项目的立体纸艺贺卡与烫金交互灵感源自 [3dcards.theliang.com](https://3dcards.theliang.com/)（[@dongliang1993/3d-card-master](https://github.com/dongliang1993/3d-card-master)），特此致谢。本仓库代码与 7 套封面、内页插画素材均为围绕生日贺卡场景独立实现与创作。

## 开源许可 · License

本项目采用 **[PolyForm Noncommercial License 1.0.0](./LICENSE)** 开源协议：允许个人学习、非商业用途的自由使用、修改与分发，**禁止任何商业用途**，分发或衍生作品须完整保留 [LICENSE](./LICENSE) 及顶部的 `Required Notice`。
