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
| `default.conf`、`snippets/*.conf`（文件已存在于容器内） | `git pull` → `nginx -t` → `nginx -s reload` |
| `Dockerfile`（如新增 COPY） | `git pull` → `compose up -d --build nginx` → `nginx -t` → `reload` |
| `docker-compose.yml`（挂载/端口） | `git pull` → `compose up -d --build nginx` → `nginx -t` → `reload` |
| **新增 include 片段文件**（容器内尚不存在） | **必须先重建容器**，见下方"首次应用" |

**只有 Dockerfile / compose 变更才需要重建容器**；纯 `default.conf` 与已存在片段文件的
变更走 reload 即可（两者都是 bind mount，容器内文件随宿主更新）。

## 首次应用（本次审查引入的变更走这条）

`default.conf` 新增了 `include /etc/nginx/snippets/security-headers.conf`。
**旧容器里没有这个文件**（此前不存在 `snippets/` 目录），直接 `nginx -t` 会因
include 目标缺失而失败。本次同时改了 `Dockerfile`（COPY snippets）与
`docker-compose.yml`（新增 snippets / logs 挂载），因此首次必须重建容器：

```bash
cd /www/MiragEdge/MiragEdge-DocWeb
git pull

# 1) 先重建容器：把 snippets 片段与 logs 挂载带进容器
#    （顺序不能反：此时旧容器内没有 /etc/nginx/snippets，nginx -t 必然失败）
cd .DockerCompose && docker compose up -d --build nginx && cd ..

# 2) 重建后再校验语法
docker exec nginx nginx -t

# 3) 校验通过后 reload
docker exec nginx nginx -s reload
```

> `nginx -t` 是 fail-safe：失败时不会 reload，线上仍是旧配置。
> 但首次必须先重建，否则连校验都过不了。

## 后续变更（片段文件已存在时）

```bash
cd /www/MiragEdge/MiragEdge-DocWeb
git pull
docker exec nginx nginx -t          # 必须先过，否则 reload 失败并保持旧配置
docker exec nginx nginx -s reload   # 平滑 reload，零中断
```

## 验收

```bash
# 容器健康（compose 文件在 .DockerCompose/ 下，仓库根目录需用 -f 指定）
docker compose -f .DockerCompose/docker-compose.yml ps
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
轮转后用 `nginx -s reopen`（SIGUSR1）让 nginx 重开日志文件句柄：

```text
# /etc/logrotate.d/miragedge-nginx
/www/MiragEdge/MiragEdge-DocWeb/logs/nginx/*.log {
    daily
    rotate 14
    compress
    delaycompress
    missingok
    notifempty
    postrotate
        docker exec nginx nginx -s reopen >/dev/null 2>&1 || true
    endscript
}
```

> 不要用 `copytruncate`：nginx 不会主动重建文件句柄，truncate 后它仍按旧 fd offset
> 继续写入，会在日志文件前部留下稀疏空洞。必须走 reopen 让 nginx 换新 fd。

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

站点内容回滚（配置回滚不覆盖这一层）：

```bash
# 方式一：git revert 后重新走 CI 发布（推荐，走完整门禁）
git revert <sha> && git push origin main

# 方式二：3 天内从 Actions artifact 取上一版 site.tar.gz 手工替换（绕过 CI 门禁，仅紧急时用）
scp site.tar.gz root@dev.miragedge.top:/tmp/
ssh root@dev.miragedge.top 'bash -s' <<'EOF'
set -euo pipefail
DEST="/www/MiragEdge/MiragEdge-DocWeb/build/miragedge.top"
STAGE="/www/MiragEdge/MiragEdge-DocWeb/build/.site-stage"
rm -rf "$STAGE" && mkdir -p "$STAGE"
tar -xzf /tmp/site.tar.gz -C "$STAGE"
rsync -a --delete --delay-updates "$STAGE/" "$DEST/"
rm -rf "$STAGE" /tmp/site.tar.gz
EOF
```

回滚后 HTML 需等 `s-maxage=60` 自然过期，或在 ESA 控制台刷新；
`/version.json`、`/data/**`、`*.md`、`llms*.txt` 是 no-store，无需刷新。
