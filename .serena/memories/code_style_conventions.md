# Happy CLI代码风格和约定

## TypeScript约定

### 严格类型要求
```typescript
// ✅ 好的 - 明确的类型
function processMessage(message: string, options: ProcessOptions): Promise<Result> {
    // 实现
}

// ❌ 坏的 - 未类型化代码
function processMessage(message, options) {
    // 实现
}
```

### 函数签名
- 所有函数必须有明确的参数类型和返回类型
- 使用接口定义复杂参数
```typescript
interface SpawnSessionOptions {
    directory: string;
    sessionId?: string;
    machineId?: string;
    approvedNewDirectoryCreation?: boolean;
    agent?: 'claude' | 'codex';
    token?: string;
}

async function spawnSession(options: SpawnSessionOptions): Promise<SpawnSessionResult> {
    // 实现
}
```

### 类的使用
- **尽可能少使用类**
- 优先使用函数和接口
- 只在需要状态管理和复杂生命周期时使用类

### JSDoc注释
每个文件都应该有头部注释：
```typescript
/**
 * @file 机器注册和状态管理的API客户端
 * 
 * 处理与Happy服务器的机器级通信，包括：
 * - 机器注册和元数据更新
 * - Daemon状态同步
 * - 实时WebSocket连接
 * - RPC处理器管理
 */
```

### 导入风格
```typescript
// ✅ 使用@/别名
import { logger } from '@/ui/logger';
import { ApiClient } from '@/api/api';

// ✅ 所有导入在文件顶部
import fs from 'node:fs/promises';
import { join } from 'node:path';
import { ApiMachineClient } from './apiMachine';

// ❌ 绝不在代码中间导入
function someFunction() {
    const { logger } = require('@/ui/logger'); // 禁止！
}
```

### 导出风格
```typescript
// ✅ 优先命名导出
export function authAndSetupMachineIfNeeded(): Promise<AuthResult> {
    // 实现
}

export interface MachineMetadata {
    host: string;
    platform: string;
    // ...
}

// ✅ 偶尔使用默认导出（主要函数）
export default function startDaemon(): Promise<void> {
    // 实现
}
```

## 禁止事项

### 不要创建小函数/getter/setter
```typescript
// ❌ 坏的 - 不必要的小函数
function getHostname(): string {
    return os.hostname();
}

// ✅ 好的 - 直接使用
const hostname = os.hostname();
```

### 避免过度的if语句
```typescript
// ❌ 坏的 - 过多的控制流变化
function processResult(result: ApiResult) {
    if (result.success) {
        if (result.data) {
            if (result.data.sessions) {
                if (result.data.sessions.length > 0) {
                    // 处理逻辑
                }
            }
        }
    }
}

// ✅ 好的 - 早期返回和更好的设计
function processResult(result: ApiResult) {
    if (!result.success || !result.data?.sessions?.length) {
        return;
    }
    
    // 处理逻辑
}
```

## 错误处理模式

### 优雅的错误处理
```typescript
try {
    const response = await axios.post(url, data);
    logger.debug('Request successful', response.data);
    return response.data;
} catch (error) {
    logger.debug('Request failed:', error);
    throw new Error(`Failed to process request: ${error instanceof Error ? error.message : 'Unknown error'}`);
}
```

### 使用中止控制器
```typescript
const abortController = new AbortController();

try {
    const response = await fetch(url, {
        signal: abortController.signal,
        // 其他选项
    });
} catch (error) {
    if (error.name === 'AbortError') {
        logger.debug('Request aborted');
        return;
    }
    throw error;
}
```

## 日志记录约定

### 文件日志优先
```typescript
// ✅ 使用文件日志进行调试
logger.debug('[DAEMON RUN] Starting daemon process...');
logger.debugLargeJson('[API] Request data:', requestData);

// ✅ 只有用户面向的消息使用console
console.log(chalk.green('✓ Authentication successful'));
console.error(chalk.red('Failed to create machine'));
```

### 日志格式
```typescript
// 使用标签标识来源
logger.debug('[DAEMON RUN] Machine registered:', machineId);
logger.debug('[API MACHINE] Connected to server');
logger.debug('[AUTH] Using existing credentials');
```

## 命名约定

### 文件命名
- TypeScript文件: `.ts`
- 测试文件: `.test.ts`
- 类型定义: `types.ts`

### 变量命名
```typescript
// ✅ 描述性名称
const pidToTrackedSession = new Map<number, TrackedSession>();
const requestShutdown = (source: string) => { /* */ };
const initialMachineMetadata: MachineMetadata = { /* */ };

// ✅ 常量使用大写
const HEARTBEAT_INTERVAL_MS = 60000;
const DEFAULT_TIMEOUT = 15000;
```

### 函数命名
```typescript
// ✅ 动词开头，描述性
async function authAndSetupMachineIfNeeded(): Promise<AuthResult>
function spawnSession(options: SpawnSessionOptions): Promise<SpawnSessionResult>
function updateDaemonState(handler: StateHandler): Promise<void>
```

## 测试约定

### 测试结构
- 单元测试使用Vitest
- 不使用模拟 - 测试进行真实API调用
- 测试文件与源文件共存
- 描述性测试名称和适当的异步处理

```typescript
describe('ApiMachineClient', () => {
    test('should connect to server and update daemon state', async () => {
        // 测试实现
    });
    
    test('should handle connection errors gracefully', async () => {
        // 测试实现
    });
});
```