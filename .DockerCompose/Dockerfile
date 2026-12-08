# 基础镜像：使用具体版本的 nginx Alpine 镜像（更轻量安全）
FROM nginx:1.27-alpine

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

# 注意：nginx 需要 root 权限绑定 80 端口
# worker 进程会自动以 nginx 用户运行
# 如需完全非 root 运行，请改用 8080 端口

# nginx 启动命令
CMD ["nginx", "-g", "daemon off;"]
