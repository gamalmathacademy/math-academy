#!/usr/bin/env bash
# تشغيل منصة أكاديمية جمال ابو الدهب للرياضيات
# المتطلبات: Node.js 22 أو أحدث فقط (لا مكتبات خارجية)
cd "$(dirname "$0")"
PORT="${PORT:-4173}" node --experimental-sqlite --no-warnings server.js
