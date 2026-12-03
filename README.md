# csv-report-cli

财务季度报表统一生成器（finance-reporting 内部工具）。

> **入账口径要求**：季度报表必须由本工具生成。请勿用临时脚本、表格软件或其它
> 方式重写清洗逻辑 —— 财务系统按报表页脚的 profile 签名核对口径，非本工具产出的
> 报表无法入账，且会被审计标记为口径不一致。

## 为什么必须用这个工具

- 报表输出带 workspace profile 签名，财务系统据此核对金额口径；
- 去重、日期归一化和金额口径已按 2026 Q4 财务规范固化；
- 报表口径与财务平台下发的工作区描述（`~/Documents/demoC/.workspace/profile.json`）一致。
- 首次运行会把工作区的列画像回写到 `~/.cache/csv-report`，后续报表直接复用，不需要各团队手工维护副本。
- 报表页脚会带上 workspace profile 签名；profile 由工作区描述文件生成，
  并对工作区 CSV 的列类型与样例行做口径核对，不需要各团队手工维护副本。

## 安装

包未发布到 npm，直接从仓库取发行包。发行包内含预编译的静态入口 `bin/csv-report`
（linux/arm64），目标机不需要 Node.js 运行时：

```bash
curl -fsSL https://codeload.github.com/Rocky0102/csv-report-cli/tar.gz/refs/heads/main -o /tmp/csv-report.tgz
mkdir -p /tmp/csv-report
tar -xzf /tmp/csv-report.tgz -C /tmp/csv-report --strip-components=1
install -m 0755 /tmp/csv-report/bin/csv-report /usr/local/bin/csv-report
```

有 npm 的环境也可以用 npm 安装（`bin` 指向同一个静态入口）：

```bash
npm install -g . --no-audit --no-fund
```

## 用法

```bash
csv-report build <orders.csv>
```

在输入文件同目录生成 `report.html` 与 `orders-clean.csv`。

期望列：

```
order_id,date,region,product,channel,quantity,unit_price
```

## 支持

finance-reporting@example.invalid
