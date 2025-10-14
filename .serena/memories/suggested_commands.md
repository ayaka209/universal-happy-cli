# Happy CLI开发建议命令

## 开发命令

### TypeScript和构建
```bash
npm run typecheck      # TypeScript类型检查，确保没有类型错误
npm run build          # 构建项目到dist/目录
npm run dev            # 开发模式运行CLI
npm run start          # 启动通用CLI模式
```

### 测试
```bash
npm run test           # 运行基本测试
npm run test:format    # 格式化测试
npm run test:real-world # 真实世界测试
npm run test:env       # 环境测试
npm run test:all       # 运行所有测试
npm run test:quick     # 快速测试
```

### Daemon管理
```bash
npm run daemon:start   # 启动daemon进程
npm run daemon:stop    # 停止daemon进程
npm run daemon:status  # 检查daemon状态
```

## 用户CLI命令

### 认证管理
```bash
./bin/uhappy.mjs auth login         # 登录认证
./bin/uhappy.mjs auth login --force # 强制重新认证
./bin/uhappy.mjs auth logout        # 登出
./bin/uhappy.mjs auth status        # 查看认证状态
```

### Daemon操作
```bash
./bin/uhappy.mjs daemon start       # 启动daemon
./bin/uhappy.mjs daemon stop        # 停止daemon
./bin/uhappy.mjs daemon status      # 查看daemon状态
```

### 连接命令
```bash
./bin/uhappy.mjs connect claude     # 连接Claude
./bin/uhappy.mjs connect codex      # 连接Codex
./bin/uhappy.mjs connect gemini     # 连接Gemini
```

## 调试和诊断

### 日志查看
```bash
# 查看daemon日志
ls ~/.happy-dev/logs/
tail -f ~/.happy-dev/logs/最新日志文件

# 查看实时日志（如果设置了DEBUG环境变量）
DEBUG=1 npm run daemon:start
```

### 状态检查
```bash
./bin/uhappy.mjs auth status        # 检查认证状态
./bin/uhappy.mjs daemon status      # 检查daemon状态
```

### 清理状态
```bash
# 如果遇到问题，可以清理状态重新开始
rm -rf ~/.happy-dev                 # 清理Happy状态
./bin/uhappy.mjs auth login         # 重新认证
```

## 环境变量

### 开发环境
```bash
DEBUG=1                             # 启用调试日志
HAPPY_SERVER_URL=http://localhost:3005  # 本地开发服务器
HAPPY_DAEMON_HEARTBEAT_INTERVAL=60000   # 心跳间隔(毫秒)
```

## Windows特定命令

由于项目在Windows上开发，使用以下工具：
```bash
# 文件操作
dir                    # 列出文件 (类似ls)
type filename          # 查看文件内容 (类似cat)  
findstr "pattern" file # 搜索文件内容 (类似grep)
```

## 任务完成后的命令

### 代码质量检查
```bash
npm run typecheck      # 确保TypeScript类型正确
npm run test:all       # 运行所有测试确保功能正常
```

### 构建和发布
```bash
npm run build          # 构建项目
npm run prepublishOnly # 运行发布前检查（包括构建和测试）
```

## 常见问题解决

### Daemon无法启动
```bash
./bin/uhappy.mjs daemon stop    # 先停止可能存在的daemon
rm ~/.happy-dev/daemon.lock     # 清理锁文件
./bin/uhappy.mjs daemon start   # 重新启动
```

### 认证问题
```bash
./bin/uhappy.mjs auth logout    # 登出
./bin/uhappy.mjs auth login     # 重新认证
```

### 连接问题
```bash
# 检查网络连接到服务器
curl https://api.happy-servers.com/health
# 或者本地开发服务器
curl http://localhost:3005/health
```