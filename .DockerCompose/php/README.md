# 兄弟站 FwindEmiko-Web 预留，未编排

本目录的 `Dockerfile` 与 `uploads.ini` 属于**兄弟站（`fwindemiko`）**的 PHP-FPM 运行时，
**不在本仓库的 `docker-compose.yml` 编排范围内**，本站（MiragEdge 文档站）不依赖 PHP。

- `docker-compose.yml` 中只有 `nginx`（本站源站）与 `db`（兄弟站共享 MariaDB）两个 service，
  **没有** `php` service。
- 本站是纯静态站点：无 PHP、无 Node 常驻进程、无运行时写入。
- 改动本目录不会影响文档站；动 `db` 容器或 `/www/MiragEdge/mysql` 前必须先问兄弟站负责人。

> 保留原因：兄弟站与本站共用 `miragedge-network` 外部网络，镜像定义放在一起便于统一维护。
> 若后续兄弟站独立仓库，可整体移出。
