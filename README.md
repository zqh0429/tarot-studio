# ARCANA

面向不同文化与语言的学习、占卜和自我探索产品。当前版本提供中英文塔罗、星盘联读、知识库、每日抽牌、日记和答案之书。

## 开始开发

在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，打开 <http://127.0.0.1:8000/>。如果此前使用 <http://localhost:8000/>，请继续使用原地址，以便访问同一浏览器存档。原生 ES 模块和 JSON 读取需要 HTTP 服务。

预览无需安装前端依赖。维护脚本使用 Node.js 22+ 和 npm，无需运行 `npm install`。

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
- Cloudflare Pages 的构建命令设为 `npm run build`，构建输出目录设为 `dist`，工作目录保持仓库根目录。旧的根目录发布方式会公开文档和调研文件。更改仓库文件不会自动修改控制台设置。

公开仓库中的文件仍可通过 GitHub 访问。请勿提交密钥、真实出生资料、用户记录、未获授权的原文或内部敏感调研。

## 运行时数据

牌库允许读取公开 GitHub 数据，失败时使用站内副本。星盘和本地解读在浏览器计算。档案、日记、书签和设置保存在当前浏览器和站点来源下。复制解读或 GPT 提示词可能包含用户问题与星盘解读，分享前请检查。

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

`npm run build` 只打包静态站点，Cloudflare Pages 单独发布 `dist` 不会运行 Python。线上需要另行部署同源 `/api/reading`，配置服务端密钥、访问控制和限流；不要对公网开放此本地开发服务器。
