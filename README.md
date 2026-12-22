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

牌库允许读取公开 GitHub 数据，失败时使用站内副本。星盘和解读在浏览器计算，没有接入 AI API。档案、日记、书签和设置保存在当前浏览器和站点来源下。复制解读或 GPT 提示词可能包含用户问题与星盘解读，分享前请检查。
