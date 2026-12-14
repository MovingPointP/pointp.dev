# root を使わずに動く公式の Nginx（UID 101、8080 番）。版と digest を固定し、更新は Dependabot の PR で受け取る
FROM nginx/nginx-unprivileged:1.31.11-alpine@sha256:0f745d7ec5cb09d75655840bbb697623f07feff3a35c5d9125c2275639c5bf55

LABEL org.opencontainers.image.source="https://github.com/MovingPointP/pointp.dev"

# イメージに入っている Nginx のエラーページを出さない
USER root
RUN rm /usr/share/nginx/html/50x.html
USER 101

COPY nginx/ /etc/nginx/conf.d/
COPY html/ /usr/share/nginx/html/
