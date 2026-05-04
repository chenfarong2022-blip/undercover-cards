# 部署指南 - 谁是卧底发牌助手

## 部署到 Vercel（推荐）

### 1. 准备 Vercel KV 存储

1. 访问 [vercel.com](https://vercel.com) 注册/登录账号
2. 在 Dashboard 点击 "Create a new Project"
3. 导入你的 Git 仓库（或直接上传代码）
4. 在项目 Settings → Environment Variables 添加：
   - `KV_REST_API_URL` - 来自 Vercel KV 的 REST API URL
   - `KV_REST_API_TOKEN` - 来自 Vercel KV 的 API Token

### 2. 创建 KV 数据库

1. 在 Vercel Dashboard 中选择你的项目
2. 点击 "Storage" 标签
3. 点击 "Create Database" → 选择 "KV"
4. 选择免费套餐（免费额度足够小型游戏使用）
5. 复制 REST API URL 和 Token 到环境变量

### 3. 部署

1. 在 Vercel 项目中点击 "Deploy"
2. 等待构建完成
3. 获得分配给你的域名（如 `your-app.vercel.app`）

### 4. 自定义域名（可选）

在项目 Settings → Domains 添加你自己的域名

---

## 本地开发

```bash
cd undercover-cards
npm install
npm run dev
```

访问 http://localhost:3000

---

## 部署后使用流程

1. **主持人**：访问 `https://你的域名.com`
2. 点击"创建房间" → 设置人数 → 创建
3. 复制房间号或让玩家扫码
4. 等待玩家加入后点击"发牌"

5. **玩家**：扫描二维码或访问 `https://你的域名.com/join/房间号`
6. 输入昵称加入
7. 等待发牌后查看词语

---

## 技术架构

- **前端**：Next.js 14 (App Router) + Tailwind CSS
- **后端**：Next.js API Routes
- **存储**：Vercel KV (基于 Redis)
- **实时**：Server-Sent Events (SSE)
- **二维码**：qrcode

---

## 注意事项

- 免费 Vercel KV 有日配额限制（10,000次写/100,000次读）
- 游戏结束后数据不会自动清除（可手动清理或添加TTL）
- 建议一场游戏结束后主持人点击"结束游戏"