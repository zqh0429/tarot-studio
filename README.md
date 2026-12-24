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

预设问题与可选牌阵见 `src/features/pair/catalog.js`。服务端保存合盘账号标记、邀请记录、所选预设、双方抽牌及合读。邀请有效期 72 小时，配对结果保留 7 天。专属链接只允许首位成功提交者参与；开放链接最多 20 人各自参与，默认不向发起人展示其配对，参与者可以主动共享。不要公开专属链接。

首次发布时按下文部署完整 Worker，保留 `wrangler.jsonc` 中的 `PAIR_ROOMS` 绑定、`PairRoom` SQLite 迁移和 `PAIR_LIMIT`。不需要另建 D1。点击生成合读时才使用已有模型密钥和 AI 限流，若启用了访问码，在合盘结果页输入。提示词见 `server/pair-reading.js`，不读取个人日记、出生信息或个人抽牌，双方共用按发起人语言生成的结果。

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
