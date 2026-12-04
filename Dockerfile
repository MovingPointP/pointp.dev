# root を使わずに動く公式の Nginx（UID 101、8080 番）。compose.yaml と同じ版と digest に固定する
FROM nginx/nginx-unprivileged:1.31.10-alpine@sha256:2f67b750ab262c5821e067286dd0dc1adaee0ee8418fbe4956e751ac614b668a

LABEL org.opencontainers.image.source="https://github.com/MovingPointP/pointp.dev"

# イメージに入っている Nginx のエラーページを出さない（compose ではフォルダごとマウントして隠していた）
USER root
RUN rm /usr/share/nginx/html/50x.html
USER 101

COPY nginx/ /etc/nginx/conf.d/
COPY html/ /usr/share/nginx/html/
