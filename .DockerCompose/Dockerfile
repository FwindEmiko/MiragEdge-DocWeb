# 基础镜像：使用具体版本的 nginx Alpine 镜像（更轻量安全）
# 1.31.7-alpine 与线上容器一致（digest sha256:892bb2152464f0c5d8972593a5f5afaf8054552580b699d95f8ff4af08c2d33d）。
# 不要退回 1.27：线上镜像 dockercompose-nginx 已运行 6 周，版本回退等于换运行时。
FROM nginx:1.31.7-alpine

# 安装 wget 用于健康检查
RUN apk add --no-cache wget

# 将自定义nginx配置替换容器默认的配置
COPY default.conf /etc/nginx/conf.d/default.conf

# 安全响应头片段：default.conf 的每个 location 都 include 它。
# 镜像内自带一份，保证即使 compose 未挂载 snippets 目录，include 也不会因文件缺失而启动失败。
COPY snippets/security-headers.conf /etc/nginx/snippets/security-headers.conf

# 创建健康检查文件
RUN echo "OK" > /usr/share/nginx/html/health

# 暴露端口
EXPOSE 80

# 注意：不要加 USER nginx。
# 当前线上容器 Config.User 为空，master 以 root 运行以绑定 80 端口，
# worker 由 nginx.conf 的 `user nginx;` 降权——这是既成事实。
# 若在此加 USER nginx，master 也会变成 nginx 用户，80 端口直接绑不上，容器起不来。
# 如需完全非 root：改用 8080 端口，或在 compose 加 cap_add: NET_BIND_SERVICE，
# 并把 logs 挂载目录 chown 给 nginx——另开议题，不在本次合并范围。

# nginx 启动命令
CMD ["nginx", "-g", "daemon off;"]
