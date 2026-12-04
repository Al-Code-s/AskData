# 问数通

问数通是一款面向大学生论文调研的在线问卷平台。学生可以创建问卷，受访者可以是消费者、员工、居民、游客、学生或其他与选题相关的人群。应用使用 Next.js App Router、TypeScript、Prisma 和 MySQL，支持手机和电脑访问。

## 功能

- **创建问卷**：手动创建、从分类模板库复制、用 AI 按主题生成或整理已有题目。按主题生成时默认 12–18 题，也可以指定题数。支持单选、多选和问答题。
- **发布与回收**：设置截止时间后发布，通过链接或二维码邀请受访者免登录填写。更新发布后，历史答卷仍可按版本查看。
- **统计与分享**：查看回收进度、题目统计和答卷明细。可生成免登录的汇总统计链接，随时关闭分享。支持导出 Excel、SPSS 和 Word。
- **管理后台**：管理用户、分类、模板、AI 接口和兑换码。普通兑换码使用一次后失效。平台同时保留一个有效体验码，每份问卷只能成功体验一次。兑换码用于「问卷一键填写」，由 AI 自动生成模拟答卷。

## 在当前电脑运行

当前工作区已经配置了独立的 MySQL 实例。重启电脑后，从项目根目录执行以下命令：

```powershell
.\scripts\start-local-mysql.ps1
npm run dev
```

使用内网穿透时，`APP_URL` 填公开 HTTPS 域名，`APP_BIND_HOST` 填穿透服务转发到的本机监听地址。问卷链接、二维码和结果分享链接使用 `APP_URL`。如果电脑的局域网 IP 变了，更新穿透服务的转发地址和 `APP_BIND_HOST` 后重启应用。当前公开入口为 [问数通](https://askdata.iepose.cn)。

### 数据库连接

| 项目 | 当前工作区 |
| --- | --- |
| 数据库类型 | MySQL 8.0.17 |
| 主机与端口 | `127.0.0.1:33306` |
| 数据库名 | `askdata` |
| 用户名 | `askdata` |
| 密码 | 查看本机 `.env` 的 `DATABASE_URL` |
| 数据目录 | `.mysql-local/data/askdata` |

在同一台电脑上使用 Navicat 或 MySQL Workbench 时，填写上表参数。应用通过 Prisma 读取 `DATABASE_URL`，连接串格式如下：

```dotenv
DATABASE_URL="mysql://askdata:<密码>@127.0.0.1:33306/askdata"
```

连接串中的用户名或密码包含特殊字符时，先对相应部分做 URL 编码。

## 在新环境初始化

需要 Node.js 22、npm 和 MySQL 8。先在 MySQL 创建使用 `utf8mb4` 字符集的数据库。在项目根目录安装依赖，并在尚无 `.env` 时从示例创建配置。

```powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| 配置项 | 填写说明 |
| --- | --- |
| `DATABASE_URL` | 新环境可访问的 MySQL 连接串 |
| `APP_URL` | 用户实际访问的网站地址，本地可用局域网 IP，线上填写公开的 HTTPS 地址 |
| `APP_BIND_HOST` | 可选。网站实际监听的本机地址。有内网穿透时填写服务端转发到的 IP |
| `APP_SECRET` | 上一步生成的随机字符串，用于验证码签名和加密 AI 密钥。迁移含已加密配置的数据时沿用原值 |
| `ADMIN_EMAIL`、`ADMIN_PASSWORD` | 用于创建或重置管理员账号，密码为 12–128 个字符 |
| `SMTP_*` | SMTP 主机、端口、账号、授权码和发件地址，用于发送注册与找回密码的验证码 |
| `SPSS_PYTHON` | 能导入 `pyreadstat` 的 Python 解释器路径，默认调用 `python` |

填好 `.env` 后运行数据库迁移。新库需要预置模板时执行 `npm run db:seed-templates`，需要新建管理员时执行 `npm run admin:create`。

```powershell
npm run db:deploy
npm run db:seed-templates
npm run admin:create
npm run dev
```

登录管理后台，在「AI 配置」填写 DeepSeek 或兼容接口的地址、模型、密钥和每日调用上限。

### SPSS 导出

建议使用项目内的 Python 虚拟环境。以下命令适用于 Windows：

```powershell
python -m venv .spss-venv
.\.spss-venv\Scripts\python.exe -m pip install -r requirements.txt
```

将 `SPSS_PYTHON` 设置为该解释器的路径，然后重启应用。

## 部署到腾讯云 CloudBase

选择 **云托管** 来运行 Next.js 服务。登录、提交答卷和导出都需要服务端和 MySQL，静态网站托管可用于独立的产品介绍页。[CloudBase 云托管](https://docs.cloudbase.net/run/introduction)

| 部署选项 | 填写值 |
| --- | --- |
| 框架 | Next.js |
| 运行环境 | Node.js 22 |
| 安装命令 | `npm ci` |
| 构建命令 | `npm run build` |
| 启动命令 | `npm start` |
| 服务端口 | `3000` |

1. 配置云托管服务能访问的 MySQL。迁移已有项目时，先备份并导入原数据库，再对目标库运行 `npm run db:deploy`。新建空库时，以迁移脚本初始化表结构。
2. 在部署环境配置 `DATABASE_URL`、`APP_URL`、`APP_SECRET` 和邮件参数。容器内的 `127.0.0.1` 指向容器自身。将 `APP_URL` 设置为用户可访问的 HTTPS 域名。
3. 需要 SPSS 导出时，在运行镜像内安装 Python 和 `requirements.txt` 中的依赖，并配置运行环境内的解释器路径。
4. 如果服务经由反向代理访问，由代理覆盖客户端 IP 请求头，以便应用正确执行按 IP 限流。
