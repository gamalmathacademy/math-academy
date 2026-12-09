# منصة أكاديمية جمال ابو الدهب للرياضيات — صورة تشغيل
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
# لا توجد أي مكتبات خارجية: الملفات فقط
COPY . .
ENV PORT=10000
EXPOSE 10000
CMD ["node", "--experimental-sqlite", "--no-warnings", "server.js"]
