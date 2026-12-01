# 成兴销售管理系统（chengxing-sales）

面向销售团队的客户与订单管理系统，提供客户管理、订单管理、拜访跟进、数据看板与用户权限管理等能力。后端基于 Fastify + Prisma + PostgreSQL，前端基于 React + Vite + Ant Design，前后端共享 Zod 契约，支持 Docker Compose 一键部署。

## 功能特性

- **登录与会话**：基于 Cookie 的会话认证，支持登录 / 登出 / 查看当前用户 / 修改密码，登录接口限流（每分钟 5 次）。
- **数据看板**：客户总数、本月新增客户、本月订单数、本月签约金额、本月拜访数，签约趋势、订单状态分布、最近拜访与待跟进客户一览。
- **客户管理**：客户的增删改查、详情（含关联订单与拜访）、按条件筛选与分页、导出 Excel。支持客户等级（A/B/C）、来源、行业、地区、下次跟进日期等字段。
- **订单管理**：销售订单的增删改查、详情、筛选分页、导出 Excel，订单状态（待签约 / 已签约 / 已完成 / 已取消），签约金额与签约 / 预计完成日期。
- **拜访管理**：客户拜访记录的增删改查、筛选分页、导出 Excel，拜访方式（上门 / 电话 / 视频 / 微信 / 其他）、拜访内容、结果与下次计划。
- **用户管理**（管理员）：创建 / 编辑 / 停用用户，重置用户密码；角色分为 `ADMIN`（管理员）与 `SALES`（销售人员）。
- **数据权限**：销售（SALES）仅可见本人负责的客户、订单与拜访；管理员（ADMIN）可见全部数据。
- **数据安全**：删除为软删除（`deletedAt` 标记）；存在关联有效订单的客户不可删除；密码使用哈希存储；生产环境开启 Helmet 安全头。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | React 18、Vite 5、Ant Design 5、TanStack Query、ECharts、React Router |
| 后端 | Node.js、Fastify 5、Prisma 6、Zod、exceljs |
| 数据库 | PostgreSQL 16 |
| 共享契约 | `@chengxing/contracts`（Zod schema 与 TS 类型，前后端共用） |
| 部署 | Docker 多阶段构建 + Docker Compose |
| 测试 | Vitest（单元）、Playwright（E2E） |

## 项目结构

```
chengxing-sales/
├── apps/
│   ├── server/                # 后端服务（Fastify + Prisma）
│   │   ├── prisma/
│   │   │   ├── schema.prisma  # 数据模型
│   │   │   ├── migrations/    # 数据库迁移
│   │   │   └── seed.ts        # 演示数据填充
│   │   ├── src/
│   │   │   ├── server.ts      # 启动入口（建管理员 + 填充演示数据 + 启动）
│   │   │   ├── app.ts         # Fastify 应用装配
│   │   │   ├── config.ts      # 环境变量配置
│   │   │   ├── bootstrap.ts   # 初始管理员与演示数据
│   │   │   ├── lib/           # 数据库、鉴权、校验、导出等公共逻辑
│   │   │   └── modules/       # auth / users / customers / orders / visits / dashboard
│   │   └── .env.example       # 后端环境变量示例
│   └── web/                   # 前端应用（React + Vite）
│       └── src/
│           ├── pages/         # 看板 / 客户 / 订单 / 拜访 / 用户 / 登录
│           ├── components/    # 布局、图表、通用组件
│           ├── api/           # 请求客户端与缓存键
│           └── auth/          # 登录态上下文
├── packages/
│   └── contracts/             # 前后端共享的 Zod 校验 schema 与 TS 类型
├── compose.yaml               # Docker Compose 编排（postgres + app）
├── Dockerfile                 # 多阶段构建镜像
├── docker-entrypoint.sh       # 容器启动脚本（迁移 + 启动）
├── .env.example               # Compose 级环境变量示例
└── package.json               # npm workspaces 根配置
```

## 快速开始（Docker Compose，推荐）

依赖：Docker 与 Docker Compose。

```bash
# 1. 克隆仓库
git clone https://github.com/yzyzhdj/chengxing-sales.git
cd chengxing-sales

# 2. 配置环境变量（可选，使用默认值即可直接启动）
cp .env.example .env
# 根据需要编辑 .env，例如修改端口、管理员密码等

# 3. 构建并启动（含 PostgreSQL 数据库）
docker compose up -d --build

# 4. 查看状态与日志
docker compose ps
docker compose logs -f app
```

启动后访问：

- 系统地址：http://localhost:3000
- 默认管理员账号：`admin` / `Chengxing@2026`

容器首次启动时会自动执行：

1. `prisma migrate deploy` 应用数据库迁移；
2. 创建初始管理员账号；
3. 若 `SEED_DEMO_DATA=true` 且库为空，填充演示数据（20 个客户、30 个订单、40 条拜访、3 个销售账号）。

常用运维命令：

```bash
docker compose up -d          # 启动（已构建过镜像时跳过构建）
docker compose up -d --build  # 重新构建并启动
docker compose down           # 停止并移除容器（数据保留在卷 postgres_data 中）
docker compose down -v        # 停止并移除容器与数据卷（清空数据库）
docker compose logs -f app    # 查看应用日志
```

> **端口说明**：Compose 默认将应用映射到宿主 `3000`、PostgreSQL 映射到 `5432`。若这些端口已被占用，可在 `.env` 中设置 `APP_PORT` 与 `POSTGRES_PORT` 更换宿主端口（容器内端口不变，应用通过内部网络访问数据库）。

## 本地开发

依赖：Node.js ≥ 20、PostgreSQL 16（本地或容器均可）。

```bash
# 1. 安装依赖（npm workspaces，根目录执行即可安装全部子包）
npm install

# 2. 配置后端环境变量
cp apps/server/.env.example apps/server/.env
# 编辑 apps/server/.env，确保 DATABASE_URL 指向可用的 PostgreSQL

# 3. 生成 Prisma Client 并执行数据库迁移
npm run db:generate
npm run db:migrate
npm run db:seed     # 可选：填充演示数据

# 4. 启动开发模式（同时启动后端 3000 与前端 5173，带热更新）
npm run dev
```

开发模式下：

- 后端：http://localhost:3000（`tsx watch` 热更新）
- 前端：http://localhost:5173（Vite 热更新）
- 前端开发服务器通过 `WEB_ORIGIN` 配置跨域，后端在非生产环境放行 `http://localhost:5173`

其他可用脚本（根目录）：

```bash
npm run build        # 构建 contracts / server / web
npm run start        # 仅启动已构建的后端（生产模式，需先 build）
npm run typecheck    # 全量类型检查
npm run lint         # ESLint 检查
npm run test         # 运行前后端单元测试
npm run test:e2e     # 运行 Playwright E2E 测试
```

## 环境变量

### Compose 级（根目录 `.env`，供 `compose.yaml` 使用）

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `POSTGRES_DB` | `chengxing_sales` | 数据库名 |
| `POSTGRES_USER` | `chengxing` | 数据库用户 |
| `POSTGRES_PASSWORD` | `ChengxingDb_2026` | 数据库密码 |
| `POSTGRES_PORT` | `5432` | PostgreSQL 宿主端口映射 |
| `APP_PORT` | `3000` | 应用宿主端口映射 |
| `ADMIN_USERNAME` | `admin` | 初始管理员用户名 |
| `ADMIN_PASSWORD` | `Chengxing@2026` | 初始管理员密码 |
| `SEED_DEMO_DATA` | `true` | 是否自动填充演示数据（仅库为空时生效） |
| `COOKIE_SECURE` | `false` | Cookie 是否仅 HTTPS（反向代理后建议设为 `true`） |
| `TRUST_PROXY` | `false` | 是否信任反向代理（启用后正确获取客户端 IP） |
| `SESSION_DAYS` | `7` | 会话有效期（天） |

### 后端级（`apps/server/.env`，本地开发时使用）

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://chengxing:ChengxingDb_2026@localhost:5432/chengxing_sales?schema=public` | 数据库连接串 |
| `HOST` | `0.0.0.0` | 监听地址 |
| `PORT` | `3000` | 监听端口 |
| `WEB_ORIGIN` | `http://localhost:5173` | 前端来源（用于开发环境 CORS 与写操作来源校验） |
| `NODE_ENV` | `development` | 运行环境；为 `production` 时由后端托管前端静态资源 |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` / `SEED_DEMO_DATA` / `COOKIE_SECURE` / `TRUST_PROXY` / `SESSION_DAYS` | 同上 | 同上 |

> 生产环境（Docker 部署）会自动设置 `NODE_ENV=production`，由 Fastify 静态托管 `apps/web/dist`，前后端同端口提供服务，无需单独配置 CORS。

## 默认账号与演示数据

| 账号 | 密码 | 角色 | 说明 |
| --- | --- | --- | --- |
| `admin` | `Chengxing@2026` | ADMIN | 初始管理员，首次启动自动创建 |
| `sales01` | `Sales@2026` | SALES | 演示销售（张晓雯），仅填充演示数据时存在 |
| `sales02` | `Sales@2026` | SALES | 演示销售（李致远） |
| `sales03` | `Sales@2026` | SALES | 演示销售（王欣怡） |

> 生产部署请务必在 `.env` 中修改 `ADMIN_PASSWORD`，并考虑将 `SEED_DEMO_DATA` 设为 `false`。

## API 概览

所有 `/api/` 下的业务接口除登录外均需登录态（通过 Cookie 中的会话令牌鉴权）。销售角色仅可见本人数据，管理员可见全部。

### 认证

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/auth/login` | 登录，返回当前用户并设置会话 Cookie（限流：5 次/分钟） |
| `POST` | `/api/auth/logout` | 登出，清除会话 |
| `GET` | `/api/auth/me` | 获取当前登录用户 |
| `POST` | `/api/auth/change-password` | 修改当前用户密码 |

### 健康检查

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查，返回 `{ status: "ok" }` |

### 用户（仅 ADMIN）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/users` | 用户列表 |
| `POST` | `/api/users` | 创建用户 |
| `POST` | `/api/users/:id/reset-password` | 重置指定用户密码 |

### 客户

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/customers` | 客户列表（支持 `page`、`pageSize` 及筛选条件） |
| `GET` | `/api/customers/export` | 导出客户列表 Excel |
| `POST` | `/api/customers` | 新建客户 |
| `GET` | `/api/customers/:id` | 客户详情（含关联订单与拜访） |
| `PATCH` | `/api/customers/:id` | 更新客户 |
| `DELETE` | `/api/customers/:id` | 删除客户（软删除） |

### 订单

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/orders` | 订单列表（支持分页与筛选） |
| `GET` | `/api/orders/export` | 导出订单列表 Excel |
| `POST` | `/api/orders` | 新建订单 |
| `GET` | `/api/orders/:id` | 订单详情 |
| `PATCH` | `/api/orders/:id` | 更新订单 |
| `DELETE` | `/api/orders/:id` | 删除订单（软删除） |

### 拜访

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/visits` | 拜访列表（支持分页与筛选） |
| `GET` | `/api/visits/export` | 导出拜访列表 Excel |
| `POST` | `/api/visits` | 新建拜访记录 |
| `GET` | `/api/visits/:id` | 拜访详情 |
| `PATCH` | `/api/visits/:id` | 更新拜访记录 |
| `DELETE` | `/api/visits/:id` | 删除拜访记录（软删除） |

### 看板

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/dashboard/summary` | 看板汇总：指标、趋势、状态分布、最近拜访、待跟进客户 |

统一错误响应格式：

```json
{ "code": "NOT_FOUND", "message": "记录不存在", "fieldErrors": { "字段名": ["错误信息"] } }
```

## 部署说明

### 反向代理（Nginx 示例）

生产环境建议前置 Nginx 处理 HTTPS，此时将 `.env` 中 `COOKIE_SECURE=true`、`TRUST_PROXY=true`：

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 数据备份

PostgreSQL 数据持久化在 Docker 卷 `chengxing-sales_postgres_data` 中，可定期备份：

```bash
docker compose exec -T postgres pg_dump -U chengxing chengxing_sales > backup_$(date +%F).sql
```

## 常见问题

**Q：在 Windows 上 `docker compose up` 后 app 容器反复重启，日志报 `exec ./docker-entrypoint.sh: no such file or directory`？**

A：这是 Windows 换行符问题。Git 在 Windows 检出时（`core.autocrlf=true`）会把 `docker-entrypoint.sh` 转为 CRLF，Linux 容器内核无法识别 `#!/bin/sh\r`。解决方法：将该脚本转为 LF 后重新构建：

```bash
# PowerShell
$p = "docker-entrypoint.sh"
$c = [System.IO.File]::ReadAllText($p) -replace "`r`n","`n"
[System.IO.File]::WriteAllText($p, $c)
docker compose up -d --build
```

可在仓库根目录添加 `.gitattributes`（内容 `docker-entrypoint.sh text eol=lf`）以避免重新克隆时复发。

**Q：提示端口 3000 / 5432 被占用？**

A：`.env` 中修改 `APP_PORT`、`POSTGRES_PORT` 更换宿主端口，例如 `APP_PORT=3001`、`POSTGRES_PORT=5433`，然后 `docker compose up -d`。应用通过 Docker 内部网络连接数据库，无需修改 `DATABASE_URL`。

**Q：忘记管理员密码怎么办？**

A：若仍有其他管理员账号，登录后在「用户管理」中重置；否则可直接修改数据库中 `users` 表的 `passwordHash`，或在 `.env` 中临时调整后重启（应用启动仅在管理员不存在时创建，不会覆盖已存在账号的密码）。

## 许可证

私有项目，未经授权不得用于商业用途。
