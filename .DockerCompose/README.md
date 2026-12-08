# 源站配置变更 runbook

> **配置变更不随 CI 上线。** CI 只发布 `.vitepress/dist` 构建产物到站点目录，
> `.DockerCompose/` 下的 nginx 配置、Dockerfile、compose 文件**不会**被部署，
> 必须人工在服务器上应用。

## 前提

服务器上的仓库路径为 `/www/MiragEdge/MiragEdge-DocWeb`，nginx 容器由此目录的
`.DockerCompose/` 启动，站点目录 `build/miragedge.top` 只读挂载为 `/web_miragedge`。

## 变更类型与对应操作

| 改了什么 | 需要执行 |
| :--- | :--- |
| `default.conf`、`snippets/*.conf` | `git pull` → `nginx -t` → `nginx -s reload` |
| `Dockerfile`（如新增 COPY） | `git pull` → `docker compose up -d --build nginx` |
| `docker-compose.yml`（挂载/端口） | `git pull` → `docker compose up -d --build nginx` |

**只有 Dockerfile / compose 变更才需要重建容器**；纯 `default.conf` 与片段文件变更
走 reload 即可（两者都是 bind mount，容器内文件随宿主更新）。

> ⚠️ 新增 `include` 片段文件时必须确认文件已存在，否则 `nginx -t` 直接失败。
> `nginx -t` 是 fail-safe：失败时不会 reload，线上仍是旧配置。

## 标准流程

```bash
cd /www/MiragEdge/MiragEdge-DocWeb
git pull

# 1) 语法校验（必须先过，否则 reload 会失败并保持旧配置）
docker exec nginx nginx -t

# 2) 仅 default.conf / snippets 变更：平滑 reload，零中断
docker exec nginx nginx -s reload

# 3) Dockerfile / compose 变更：重建容器（有短暂重启窗口）
cd .DockerCompose && docker compose up -d --build nginx
```

## 验收

```bash
# 容器健康
docker compose ps
docker exec nginx wget -qO- http://localhost/health

# 安全头与缓存语义（逐路径核对，404 也要有头）
for p in / /version.json /404.html /sw.js /sitemap.xml; do
  echo "=== $p ==="
  curl -sI "http://localhost:5173$p" | grep -iE 'cache-control|x-content-type|x-frame|referrer|permissions|content-security'
done

# 日志是否落盘
ls -la logs/nginx/ && tail -3 logs/nginx/access.log
```

## 日志轮转

访问日志落盘在 `logs/nginx/`（容器内 `/var/log/nginx`）。宿主机需配置 logrotate，
使用 `copytruncate`（nginx 不支持 reopen 信号重开文件句柄）：

```text
# /etc/logrotate.d/miragedge-nginx
/www/MiragEdge/MiragEdge-DocWeb/logs/nginx/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    copytruncate
}
```

## 不要做

- 不要往 `build/miragedge.top` 写任何文件（部署时 `rsync --delete` 会删）。
- 不要动 `db` 容器与 `/www/MiragEdge/mysql`（兄弟站数据）。
- 不要在未 `nginx -t` 的情况下 reload。
- 不要用 `docker compose down` 停 nginx（会中断站点），用 `restart`。

## 回滚

```bash
cd /www/MiragEdge/MiragEdge-DocWeb
git log --oneline -5                      # 找到上一个好版本
git checkout <sha> -- .DockerCompose      # 恢复配置
docker exec nginx nginx -t && docker exec nginx nginx -s reload
```

站点内容回滚见仓库 `docs/后端技术栈与架构说明.md` §5.3。
