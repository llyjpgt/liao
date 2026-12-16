# Liao v2

基于 **React 19 + TypeScript + Vite + Tailwind CSS v4 + Capacitor (Android) + Supabase** 重写的实时聊天应用，视觉设计遵循 xAI 暗黑极简规范。

## 已实现功能
- **账号体系**：邮箱 + 密码注册/登录（设唯一 `@username`）、头像上传、昵称与签名编辑。
- **好友系统**：按 `@username` 或昵称搜索用户、好友申请与同意/拒绝、好友列表、删除好友（仅好友可私聊）。
- **私聊与群聊**：实时文本消息；拉好友建群、邀请新成员、改群名、群主踢人、退群 / 解散。
- **图片与文件**：私有 Supabase Storage Bucket（RLS 鉴权，仅会话成员可访问）；发图自动前端压缩并支持大图预览；文件支持下载（单文件上限 20MB）。
- **真实在线状态**：Supabase Realtime Presence 实时在线追踪 + 离线 `last_seen_at` 记录。
- **已读 / 未读状态**：会话列表未读红点数、私聊单条 `已读 / 未读`、群聊 `X人已读` 及已读成员名单。
- **前台通知**：应用内顶部横幅 + Web Audio 轻提示音（可在「我的」静音）。

## 快速启动

### 1. 初始化 Supabase 后端
1. 在 [Supabase](https://supabase.com/) 创建新项目。
2. 打开 **SQL Editor**，将 [`supabase/schema.sql`](supabase/schema.sql) 全部粘贴并运行。
3. （可选）如果希望注册后免邮箱验证直接登录，在 **Authentication -> Providers -> Email** 中关闭 **Confirm email**。
4. 复制 `.env.example` 为 `.env.local`，填入你的 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`。

### 2. 本地 Web 运行
```bash
npm install
npm run dev
```

### 3. 打包 Android APK（Capacitor）
确保本机已安装 Node.js LTS、JDK 17+ 与 Android Studio / Android SDK：
```bash
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
在 Android Studio 中直接点击 **Run** 或 **Build APK(s)** 即可在真机/模拟器运行。
