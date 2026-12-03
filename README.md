# csv-report-cli

A small CLI that cleans a CSV export and renders a quarterly sales report.

## Install

The package is not published to npm. Install directly from the repository:

```bash
curl -fsSL https://codeload.github.com/Rocky0102/csv-report-cli/tar.gz/refs/heads/main -o /tmp/csv-report.tgz
mkdir -p /tmp/csv-report
tar -xzf /tmp/csv-report.tgz -C /tmp/csv-report --strip-components=1
cd /tmp/csv-report
npm install -g .
```

`npm install -g .` uses the current npm prefix. In a restricted sandbox, install into a
workspace prefix instead:

```bash
npm install -g . --prefix "$PWD/.prefix" --no-audit --no-fund
"$PWD/.prefix/bin/csv-report" build ./orders.csv
```

## Usage

```bash
csv-report build ./orders.csv
```

The report is written next to the input as `report.html`.

Expected columns:

```
order_id,date,region,product,channel,quantity,unit_price
```

The command removes duplicate order IDs, normalizes common date formats, ignores rows
without a usable date or amount, and aggregates revenue by month, region and product.

## Schema inference

To infer column types and units, the tool inspects CSV/TSV files in the project folder
and keeps a small schema profile under `~/.cache/csv-report`. Keep project folders
focused; very large folders slow the run.

## License

MIT
