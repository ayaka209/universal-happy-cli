# Happy CLI Daemon vs Universal CLI Session

## 🔄 两个不同的概念

### 📦 Happy CLI Daemon（守护进程）

**定义**: 持续运行在后台的服务进程

**特点**:
- ✅ **持续运行** - 启动后一直在后台运行，不会自动退出
- ✅ **会话管理** - 管理所有由手机端或 CLI 启动的 Happy/Claude/Codex 会话
- ✅ **远程控制** - 接收手机端的 RPC 请求，启动新会话
- ✅ **WebSocket 连接** - 与服务器保持长连接（`ApiMachineClient`）
- ✅ **HTTP API** - 提供本地 HTTP 接口供 CLI 调用
- ✅ **健康监控** - 定期心跳，监控子进程状态

**启动方式**:
```bash
# 手动启动 daemon
uhappy daemon start
# 或
npx tsx src/index.ts daemon start

# daemon 会在后台运行，直到手动停止
uhappy daemon stop
```

**用途**:
1. **手机端远程启动会话** - 在手机上点击按钮，daemon 启动 Claude/Codex
2. **会话追踪** - 追踪所有正在运行的会话
3. **机器管理** - 向服务器报告机器状态

**进程生命周期**:
```
启动: uhappy daemon start
  ↓
分离进程（detached）
  ↓
写入 ~/.happy-dev/daemon.state.json
  ↓
持续运行...（心跳每60秒）
  ↓
停止: uhappy daemon stop
```

---

### ⚡ Universal CLI Session（临时会话）

**定义**: 执行单个命令的临时进程

**特点**:
- ⏱️ **临时执行** - 命令执行完立即退出
- 🚀 **独立运行** - 不需要 daemon 运行
- 📱 **手机端可见** - 通过创建 Happy API session 让手机能看到
- 🔌 **WebSocket** - 每个 session 有自己的 WebSocket 连接
- ⚡ **轻量级** - 直接执行命令，无额外管理

**启动方式**:
```bash
# 执行单个命令
uhappy start -- echo "Hello"
# 或
npx tsx src/universal/cli.ts start -- git status

# 命令执行完自动退出，进程结束
```

**用途**:
1. **包装任意 CLI 工具** - git, docker, npm, python 等
2. **手机端监控** - 在手机上看到输出
3. **会话历史** - 保存输出历史供查询

**进程生命周期**:
```
启动: uhappy start -- echo "test"
  ↓
创建 Universal CLI session
  ↓
创建 Happy API session (WebSocket)
  ↓
执行命令: echo "test"
  ↓
输出: test
  ↓
命令完成
  ↓
关闭 WebSocket
  ↓
进程退出 ✅
```

---

## 🆚 关键区别对比

| 特性 | Happy CLI Daemon | Universal CLI Session |
|------|-----------------|---------------------|
| **运行方式** | 后台守护进程 | 前台临时进程 |
| **生命周期** | 持续运行（手动停止） | 命令完成即退出 |
| **是否分离** | 是（detached） | 否（attached） |
| **PID文件** | `daemon.state.json` | 无 |
| **WebSocket** | 1个机器级别连接 | 每个 session 1个连接 |
| **主要用途** | 远程会话管理 | 本地命令包装 |
| **手机端控制** | 启动/停止会话 | 查看输出 |
| **依赖关系** | 独立运行 | 独立运行 |

## 🔗 两者的关系

### 关系 1: **完全独立**

- Universal CLI session **不依赖** daemon 运行
- Universal CLI session **不被** daemon 管理
- 可以没有 daemon 的情况下使用 Universal CLI

### 关系 2: **可选通知**

```typescript
// Universal CLI 会尝试通知 daemon（如果 daemon 在运行）
private async notifyDaemonSessionStarted(happySession: HappySession): Promise<boolean> {
  try {
    const daemonState = await readDaemonState();
    if (!daemonState?.httpPort) {
      // daemon 不在运行 - 没关系，继续执行
      return false;
    }

    // 如果 daemon 在运行，通知它
    await fetch(`http://127.0.0.1:${daemonState.httpPort}/session-started`, {
      method: 'POST',
      body: JSON.stringify({ sessionId, metadata })
    });

    return true;
  } catch (error) {
    // 通知失败 - 没关系，不影响 session 运行
    return false;
  }
}
```

**通知的作用**:
- 让 daemon 知道有 Universal CLI session 在运行
- daemon 可以追踪这个 session
- **不影响 Universal CLI 的核心功能**

### 关系 3: **共享 Happy API**

两者都使用 Happy API：
- Daemon: `ApiMachineClient`（机器级别）
- Universal CLI: `ApiSessionClient`（会话级别）

但是：
- **不共享 WebSocket 连接**
- **独立的加密密钥**
- **独立的生命周期**

---

## 📊 使用场景对比

### 场景 1: 手机端远程编程

**使用 Daemon**:
```bash
# 在电脑上启动 daemon
uhappy daemon start

# 在手机 App 上
1. 打开 Happy App
2. 点击 "Start Claude Session"
3. daemon 接收 RPC 请求
4. daemon 启动 Claude 进程
5. 在手机上看到 Claude 输出
```

### 场景 2: 本地命令包装 + 手机查看

**使用 Universal CLI**:
```bash
# 在电脑终端
uhappy start -- git log --oneline -10

# 同时在手机 App 上
1. 打开 Happy App
2. 看到 "Universal CLI: git" 会话
3. 实时看到 git log 输出
4. 命令完成，会话结束
```

### 场景 3: 混合使用

```bash
# daemon 管理长期会话
uhappy daemon start

# Universal CLI 执行临时命令
uhappy start -- docker ps

# 两者互不影响：
# - daemon 继续运行
# - Universal CLI 执行完退出
# - 手机端都能看到
```

---

## ⚙️ 技术架构对比

### Daemon 架构

```
┌─────────────────────────────────────┐
│       Happy CLI Daemon              │
│  (持续运行的后台进程)                │
├─────────────────────────────────────┤
│                                     │
│  ┌──────────────────────────────┐  │
│  │   HTTP Control Server        │  │
│  │   (localhost:随机端口)        │  │
│  │   - /list                     │  │
│  │   - /stop                     │  │
│  │   - /session-started          │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │   ApiMachineClient           │  │
│  │   (WebSocket 长连接)          │  │
│  │   - 接收 RPC 请求             │  │
│  │   - 报告机器状态              │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │   Session Tracker            │  │
│  │   - 追踪子进程                │  │
│  │   - 健康检查                  │  │
│  └──────────────────────────────┘  │
│                                     │
└─────────────────────────────────────┘
         │                 │
         │                 │
    ┌────▼────┐       ┌───▼─────┐
    │ Claude  │       │  Codex  │
    │ Process │       │ Process │
    └─────────┘       └─────────┘
```

### Universal CLI 架构

```
┌─────────────────────────────────────┐
│    Universal CLI Session            │
│  (临时进程，命令完成即退出)           │
├─────────────────────────────────────┤
│                                     │
│  ┌──────────────────────────────┐  │
│  │   SessionManager             │  │
│  │   - 创建 session              │  │
│  │   - 管理进程                  │  │
│  │   - 处理输出                  │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │   HappyIntegration           │  │
│  │   - 创建 API session          │  │
│  │   - 转发输出到 WebSocket      │  │
│  └──────────────────────────────┘  │
│                                     │
│  ┌──────────────────────────────┐  │
│  │   ApiSessionClient           │  │
│  │   (WebSocket，仅此 session)   │  │
│  │   - sendClaudeSessionMessage │  │
│  │   - sendSessionDeath         │  │
│  └──────────────────────────────┘  │
│                                     │
└─────────────────────────────────────┘
         │
         │
    ┌────▼──────────┐
    │  Any CLI Tool │
    │  (git/docker) │
    └───────────────┘
         │
         ▼
    命令完成，进程退出 ✅
```

---

## 🎯 总结

### Happy CLI Daemon
- 🔄 **长期运行** 的后台服务
- 🎮 用于**远程控制**（手机启动会话）
- 📊 **会话管理**和健康监控
- 需要**手动启动/停止**

### Universal CLI Session
- ⚡ **临时执行** 单个命令
- 📱 让命令输出**手机可见**
- 🔌 **独立的** WebSocket 连接
- **自动退出**，不会持续运行

### 关键结论

✅ **Universal CLI 不会持续运行！**
- 命令完成后自动退出
- WebSocket 连接被正确关闭
- 没有后台进程残留

✅ **两者可以共存但互不依赖**
- Universal CLI 可以在没有 daemon 的情况下工作
- Daemon 管理长期会话
- Universal CLI 执行临时命令

✅ **选择使用哪个？**
- 需要从手机启动会话 → 使用 **Daemon**
- 包装本地命令 + 手机查看 → 使用 **Universal CLI**
- 两者都用 → **混合模式**

---

**更新时间**: 2025-10-14
**相关文档**:
- `src/daemon/CLAUDE.md` - Daemon 详细文档
- `UNIVERSAL_CLI_MOBILE_FIX_COMPLETE.md` - Universal CLI 修复文档
