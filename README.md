# ARCANA

面向不同文化与语言的学习、占卜和自我探索产品。当前版本提供中英文塔罗、双人合盘、星盘联读、知识库、每日抽牌、日记和答案之书。

## 开始开发

在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，打开 <http://127.0.0.1:8000/>。如果此前使用 <http://localhost:8000/>，请继续使用原地址，以便访问同一浏览器存档。原生 ES 模块和 JSON 读取需要 HTTP 服务。

预览无需安装前端依赖。构建使用 Node.js 22+ 和 npm。首次构建前运行 `npm ci` 安装 esbuild 和邀请二维码依赖。

| 从这里开始 | 位置 |
| --- | --- |
| 产品方向、待讨论问题 | [产品方向](docs/product.md) |
| 功能、内容、语言包、协作约定 | [架构与协作](docs/architecture.md) |
| 竞品资料和调研方法 | [调研目录](research/README.md) |
| 参考文献、牌图出处 | [星盘联读来源](docs/sources.md) · [牌图来源](art/SOURCES.md) |
| 页面与代码 | [页面结构](index.html) · [启动入口](src/main.js) · [业务功能](src/features/) |
| 发布内容 | [中英文语言包](src/locales/) · [知识数据](data/) |

## 检查与发布

- `npm test` 检查语言包、牌卡、牌阵、日记快照、模块依赖和本地数据副本。
- 牌库以 `data/cards.json`、`data/waite.json` 为准。更新后运行 `npm run sync:data`，连同根目录的两个兼容副本一起提交。
- `npm run build` 先检查，再重建 `dist/`。用 `python3 -m http.server 8001 --bind 127.0.0.1 --directory dist` 验证发布内容。
- Cloudflare Workers 的发布配置见下文。仅发布 dist，避免公开内部文件。

公开仓库中的文件仍可通过 GitHub 访问。请勿提交密钥、真实出生资料、用户记录、未获授权的原文或内部敏感调研。

## 运行时数据

牌库固定读取本站 data/cards.json 和 data/waite.json，使用经典韦特牌面，不接受外部牌库地址。每日分享图在浏览器本地生成。星盘和本地解读在浏览器计算。档案、日记、书签和设置保存在当前浏览器和站点来源下。复制解读或 GPT 提示词可能包含用户问题与星盘解读，分享前请检查。

## 双人合盘

双人合盘使用 Cloudflare Worker 和 SQLite Durable Objects，不能只发布静态文件，也不走本地 `server.py`。运行 `npm ci`、`npx wrangler dev --local`，打开开发地址的 `/#pair`。发起人注册后保存一次性展示的恢复码；用另一个浏览器或无痕窗口打开邀请链接测试参与。游客无需注册，依靠同站 HttpOnly Cookie 回看自己的配对，清除 Cookie 后无法找回游客记录。

探索主题与问题见 `src/features/pair/themes.js`，牌阵见 `src/features/pair/catalog.js`。邀请图只显示主题、牌阵和参与方式。打开链接即可查看共同问题和发起人昵称。请勿在共同问题里写私密信息。服务端不再接收关系标签作为解读依据。专属链接只允许首位成功提交者参与。开放链接最多 20 人各自参与，默认只展示参与人数，参与者可以主动共享自己的配对。邀请有效期 72 小时，结果保留 7 天。

- 私人心意保存在当前标签页的 sessionStorage，浏览器用本人牌面生成回信，不发送给服务器或模型。双向彩蛋独立于私人心意，仅已共享的配对可参加。双方分别确认愿意并同意揭晓后，才显示隐藏牌。其他选项不提交。
- 星盘默认关闭。出生资料留在浏览器。勾选后确认抽牌时，浏览器提交本题所需星体的黄经（精度 0.1°）及时间是否未知。位置数据也属于个人信息。发起人的位置仅为这次邀请保留，满员、撤销或到期时清除。每位参与者可以独立决定是否加入，服务端只为双方均授权的配对保留比较摘要。共同解读可能提及相位。

### 双人星盘与塔罗的取材规则

参考 [Astrodienst 比较盘](https://www.astro.com/astrowiki/en/Synastry) 和 [主要相位](https://www.astro.com/astrology/in_aspect_e.htm)，把两张本命盘的跨盘相位作为象征性的对话素材。以下主题优先级、容许度和牌位搭配是本产品的编辑选择，没有预测关系的科学效力。合拍分数只使用牌面。

| 主题 | 优先比较 | 灵魂共振牌位 | 命运交织牌位 |
| --- | --- | --- | --- |
| 默契程度 | 水星与月亮、水星与水星 | 相处表达 | 距离 |
| 彼此印象 | 上升与太阳或金星 | 相处表达 | 吸引 |
| 灵魂共振 | 月亮与月亮、太阳与月亮 | 内在需求 | 信任 |
| 相遇意义 | 太阳或水星与木星 | 关系期待 | 下一步 |
| 未说出口 | 金星与火星、金星与月亮 | 内在需求 | 吸引 |
| 未来轨迹 | 土星与太阳、月亮或金星 | 关系期待 | 下一步 |
| 幸运磁场 | 木星与太阳、金星或水星 | 关系期待 | 下一步 |
| 携手同行 | 水星与火星或土星 | 相处表达 | 下一步 |

`server/synastry.js` 双向比较，取两点间的短弧，检查合、六合、刑、拱、冲。通常容许 6°，六合 4°，涉及上升 3°。时间未知时跳过该方的月亮、上升和当天可能换星座的星体，收紧其他容许度。按主题优先级和相位偏差筛到至多两条，无合适相位时仅比较稳定元素，无可用组合时回到纯塔罗。只给 AI 发送本题摘要和对应牌位，其余牌阵由模型选用相关牌位。

延伸阅读包括 [月亮与水星](https://cafeastrology.com/synastry/moon_mercury_aspects.html)、[金星与火星](https://cafeastrology.com/synastry/venus_mars_aspects.html)、[太阳与木星](https://cafeastrology.com/synastry/sun_jupiter_aspects.html) 和 [出生时刻的限制](https://www.astro.com/faq/fq_de_time_p.htm?lang=e)。

首次发布时按下文部署完整 Worker，保留 `wrangler.jsonc` 中的 `PAIR_ROOMS` 绑定、`PairRoom` SQLite 迁移和 `PAIR_LIMIT`。不需要另建 D1。点击生成合读时才使用已有模型密钥和 AI 限流，若启用了访问码，在合盘结果页输入。提示词见 `server/pair-reading.js`，只使用共同问题、双方牌面及可选的星盘比较摘要。由单人解读发起时，沿用明确选择共享的牌面，不发送原解读。生成语言沿用发起人的语言。

## 可选的 AI 解读

本地使用 AI 时以 `server.py` 代替静态服务器。使用 Python 3.9+：

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python server.py --configure  # macOS 钥匙串，首次配置或更换密钥时运行
.venv/bin/python server.py
```

打开 <http://localhost:8000/>。服务端优先读取 `WOCHOVY_API_KEY` 环境变量，否则从 macOS 钥匙串读取当前用户的同名条目。不要在前端或仓库中保存密钥。查看 AI 服务状态仅检查后台配置，不请求模型。

主动点击 AI 解读后，前端把问题和实际牌阵交给同源 `/api/reading`，由 Python 后台选择 `reading_prompts.py` 中的提示词，经 OpenAI SDK 请求 `https://wochovy.cc/v1` 的 `deepseek-v4.1-flash-1214`。星盘联读额外发送计算后的摘要，不发送原始出生资料。解读保存在当前会话，保存日记后可离线查看原文。旧版快照仍可读取。

### Cloudflare Workers 部署

使用现有 tarot-studio Worker，仓库根目录构建。Build command 留空（Wrangler 会自动执行 `npm run build`），Deploy command 填 `npx wrangler deploy`。删除旧命令中的 `--assets` 或 Pages 部署参数。Wrangler 读取 wrangler.jsonc，同时发布 worker.js 和 dist/。不要把仓库根目录作为静态目录。

在 Production → Settings → Variables and Secrets 选择 Add → Secret，先设置可选的 `READING_ACCESS_CODE`（独立随机英文数字串），再设置 `WOCHOVY_API_KEY`，点击 Deploy。不要放在 Build variables 或代码里。访问码启用后，在网页「AI 服务状态」输入访问码，每次刷新后需要重新输入。不要把供应商密钥当作访问码。

未设访问码时，任何人都可消耗模型额度。来源检查不能代替身份验证。每个 Cloudflare 节点按 IP 每分钟限制 5 次 POST，并非全局费用上限。建议同时设置供应商消费额度。需要停用时删除模型密钥。

访问 `/api/reading` 应看到 JSON。configured 表示密钥存在，restricted 表示已设置访问码。此检查不验证密钥有效性，不产生模型调用。若返回网页，检查部署日志是否使用了 Worker 入口。Python 服务仅用于本地开发。
