# 问数通

面向大学生论文调研的问卷平台，使用 Next.js、TypeScript、Prisma 和 MySQL。

## 本地启动

当前工作区已配置独立的本地 MySQL 实例，连接地址为 `127.0.0.1:33306`，数据库名为 `askdata`。重启电脑后，在项目目录执行 `.\scripts\start-local-mysql.ps1` 启动该实例。已有本地 `.env` 时可直接使用其中的数据库配置。

需要 Node.js 22 和 MySQL 8。先在本机 MySQL 创建 `askdata` 数据库，字符集使用 `utf8mb4`，然后执行：

```powershell
npm ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

在 `.env` 填写下面这些值：

- `DATABASE_URL` 填项目数据库连接串。连接串中的账号密码有特殊字符时使用 URL 编码。
- `APP_SECRET` 填上一步生成的随机字符串，用于验证码签名和加密 AI 密钥。保存真实密钥后应持续使用同一值。
- `ADMIN_EMAIL`、`ADMIN_PASSWORD` 填初始管理员账号，管理员密码为 12–128 个字符。
- `APP_URL` 填受访者能访问的地址。本机可用 `ipconfig` 查看局域网 IPv4，再设置 `http://<局域网 IP>:3000`。启动命令会使用配置中与本机网卡匹配的 IP，问卷和结果的分享链接也会使用该地址。局域网 IP 变化后，更新此值并重启服务。对外分享使用部署后的 HTTPS 域名。
- `SMTP_*` 填邮件服务的主机、端口、认证信息和发件地址，邮箱注册及找回密码通过该服务发送验证码。

```powershell
npm run db:deploy
npm run admin:create
npm run dev
```

浏览器打开配置的 `APP_URL`，使用管理员账号登录后进入后台。管理员账号的密码可通过更新 `.env` 并再次执行 `npm run admin:create` 重置。

SPSS 导出使用 Python 和 pyreadstat。安装依赖后，将 `SPSS_PYTHON` 指向能导入 pyreadstat 的解释器，默认使用 `python`。

```powershell
python -m pip install -r requirements.txt
```

生产构建使用 `npm run build` 和 `npm start`。在反向代理上覆盖传入的客户端 IP 头，再把可信地址转交给应用，以便按 IP 限流。

## 使用流程

1. 管理后台可以维护分类、上传或粘贴 JSON 模板和上下架，模板编辑区提供示例。AI 配置填写 DeepSeek 或兼容接口的地址、模型、密钥和每日额度。
2. 普通用户注册后，可以手动创建、从模板复制，或用 AI 生成和整理题目。设置北京时间截止日期后发布，分享链接或二维码。
3. 受访者可在手机或电脑上直接提交。用户可以查看各版问卷的答卷、基础图表，下载 Excel、SPSS 或 Word。发布更新会保留历史答卷所属版本，截止后仍可统计和导出。
4. 管理员可以发放无有效期的一次性兑换码，每个码单次上限可设为 1–10,000 份。兑换确认后按用户输入份数生成，上限内的未用余额随兑换失效。生成答卷与兑换同时提交，数据保留系统生成标识。线下购买和发码由管理员处理。
