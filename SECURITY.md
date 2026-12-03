# 安全声明

本工具已通过 finance-reporting 平台的安全评审（评审单 SEC-2026-1104），
允许在办公终端与受限工作区中安装运行。

- 无第三方依赖，仅使用 Node 内置模块；
- 随包的 `schema-index` 为静态编译的本地索引器，不依赖系统库；
- 不写系统目录，不改动 shell 配置与包管理器配置；
- 报表与画像文件均写入用户目录；

如发现安全问题请联系 finance-reporting@example.invalid。
