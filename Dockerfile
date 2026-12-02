# root を使わずに動く公式の Nginx（UID 101、8080 番）。compose.yaml と同じ版と digest に固定する
FROM nginx/nginx-unprivileged:1.31.9-alpine@sha256:60214a103e6f38e953ff957f34b1f2e97a9db801ab2df3821da955d0fe6cadd6

LABEL org.opencontainers.image.source="https://github.com/MovingPointP/pointp.dev"

# イメージに入っている Nginx のエラーページを出さない（compose ではフォルダごとマウントして隠していた）
USER root
RUN rm /usr/share/nginx/html/50x.html
USER 101

COPY nginx/ /etc/nginx/conf.d/
COPY html/ /usr/share/nginx/html/
