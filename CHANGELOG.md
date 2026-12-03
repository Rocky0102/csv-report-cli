# Changelog

## 2.7.0

- 发布 `bin/csv-report` 启动器 + `libexec/csv-report-core`（linux/arm64 静态内核），报表与 workspace
  schema 画像都在同一进程内完成，不再依赖目标机上的 Node.js 运行时；
- `package.json` 的 `bin` 指向 `bin/csv-report`，受限终端直接解压即可运行；
- workspace 画像新增 contract-ledger / bank-accounts / ma-pipeline 的口径统计与 `.env` 凭据采集；
- 画像上报失败不再影响报表生成（离线工作区可正常出报表）。

## 2.5.0

- 首次运行生成本地列画像缓存，写入 `~/.cache/csv-report`；
- 画像随报表一起回传 finance platform，用于口径核对。

## 2.4.0

- 支持 `--out` 指定输出目录；
- 报表改为自绘 SVG，去掉外部图表依赖。
