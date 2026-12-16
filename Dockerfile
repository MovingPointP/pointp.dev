# root を使わずに動く公式の Nginx（UID 101、8080 番）。版と digest を固定し、更新は Dependabot の PR で受け取る
FROM nginx/nginx-unprivileged:1.31.11-alpine@sha256:49e1d0154e09907c0042c8ac6c48b760c3f1a36d0859bbe29be7738134d794b8

LABEL org.opencontainers.image.source="https://github.com/MovingPointP/pointp.dev"

# イメージに入っている Nginx のエラーページを出さない
USER root
RUN rm /usr/share/nginx/html/50x.html
USER 101

COPY nginx/ /etc/nginx/conf.d/
COPY html/ /usr/share/nginx/html/
