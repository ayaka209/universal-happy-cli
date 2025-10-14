# Happy CLI项目概述

## 项目目的
Happy CLI是一个命令行工具，作为Claude Code的包装器，提供远程控制和会话共享功能。它是三组件系统的一部分：
1. **handy-cli** (此项目) - Claude Code的CLI包装器
2. **handy** - React Native移动客户端  
3. **handy-server** - 带Prisma的Node.js服务器 (托管在 https://api.happy-servers.com/)

## 技术栈
- **运行时**: Node.js, TypeScript
- **Claude集成**: `@anthropic-ai/claude-code` SDK
- **网络**: Socket.IO客户端, Axios
- **加密**: TweetNaCl
- **终端**: node-pty, chalk, qrcode-terminal
- **验证**: Zod
- **测试**: Vitest
- **构建**: pkgroll, tsx

## 代码风格偏好

### TypeScript约定
- **严格类型**: 无未类型化代码
- **清晰函数签名**: 明确的参数和返回类型
- **尽可能少的类**
- **全面的JSDoc注释**: 每个文件都包含说明职责的头部注释
- **导入风格**: 使用 `@/` 别名进行src导入
- **文件扩展名**: TypeScript文件使用 `.ts`
- **导出风格**: 优先使用命名导出

### 禁止事项
- 创建愚蠢的小函数/getter/setter
- 过度使用 `if` 语句
- **绝不在代码中间导入模块** - 所有导入必须在文件顶部

### 错误处理
- 优雅的错误处理和适当的错误消息
- 使用 `try-catch` 块和特定的错误日志
- 可取消操作的中止控制器

## 项目结构

### `/src/api/` - API模块
处理服务器通信和加密
- `api.ts` - 会话管理的主API客户端类
- `apiMachine.ts` - 基于WebSocket的机器注册和管理
- `auth.ts` - 使用TweetNaCl进行加密签名的认证流程
- `encryption.ts` - 使用TweetNaCl的端到端加密工具

### `/src/claude/` - Claude集成
核心Claude Code集成层
- `loop.ts` - 管理交互/远程模式的主控制循环
- `sdk/` - Claude SDK直接集成
- `utils/` - Claude相关工具函数

### `/src/daemon/` - Daemon系统  
后台daemon进程管理
- `run.ts` - 主daemon启动和运行逻辑
- `controlServer.ts` - HTTP控制服务器
- `controlClient.ts` - Daemon控制客户端

### `/src/ui/` - UI模块
用户界面组件
- `logger.ts` - 集中式日志系统，输出到文件
- `qrcode.ts` - 移动认证的二维码生成

## 关键特性

### 1. 双模式操作
- **交互模式**: 终端用户输入
- **远程模式**: 移动应用控制

### 2. 端到端加密
- 所有通信在离开设备前加密
- 使用TweetNaCl进行加密

### 3. 会话持久化
- 允许跨重启恢复会话
- 文件系统监控Claude会话文件

### 4. 实时消息传递
- Socket.IO用于实时更新
- RPC处理器注册远程过程调用

## 运行命令

### Daemon管理
```bash
npm run daemon:start    # 启动daemon
npm run daemon:stop     # 停止daemon  
npm run daemon:status   # 检查daemon状态
```

### 开发
```bash
npm run dev            # 开发模式运行
npm run build          # 构建项目
npm run test           # 运行测试
npm run typecheck      # TypeScript类型检查
```

### 通用包装模式
```bash
npm run start          # 通用CLI模式
```

## 数据流

1. **认证**: 生成/加载密钥 → 创建签名挑战 → 获取认证token
2. **会话创建**: 与服务器创建加密会话 → 建立WebSocket连接
3. **消息流**: 
   - 交互模式: 用户输入 → PTY → Claude → 文件监控器 → 服务器
   - 远程模式: 移动应用 → 服务器 → Claude SDK → 服务器 → 移动应用

## 安全考虑
- 私钥存储在 `~/.handy/access.key` 中，具有受限权限
- 所有通信使用TweetNaCl加密
- 挑战-响应认证防止重放攻击
- 通过唯一会话ID进行会话隔离