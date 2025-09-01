# VIP USDT 自动收集系统

## 功能说明

该系统用于自动监控用户 USDT 余额，当用户有余额且已授权时，自动将 USDT 直接划转给指定的收款人。

### 核心功能

1. **智能合约功能**:

    - 只依赖 IERC20 接口，无需额外库
    - 管理员可修改管理员账号
    - 管理员可设置收款人账号
    - 收集用户 USDT 余额直接转给收款人
    - 支持批量收集多用户

2. **监控脚本功能**:
    - 执行一次完整扫描后自动退出
    - 自动检查余额和授权
    - 自动执行划转操作
    - **PM2 定时重启管理** - 每 30 秒自动重启脚本执行新一轮扫描

## 部署步骤

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制环境变量模板并配置：

```bash
cp env.example .env
```

编辑 `.env` 文件，填入以下信息：

```bash
# 网络配置
NETWORK=bsc
RPC_URL=https://bsc-dataseed1.binance.org/
CHAIN_ID=56

# 合约地址 (部署后更新)
COLLECTOR_CONTRACT_ADDRESS=0x0000000000000000000000000000000000000000
USDT_CONTRACT_ADDRESS=0x55d398326f99059fF775485246999027B3197955

# 管理员私钥 (请妥善保管，不要提交到代码仓库)
PRIVATE_KEY=your_private_key_here
ADMIN_ADDRESS=your_admin_address_here

# BSCScan API密钥 (用于合约验证)
BSCSCAN_API_KEY=your_bscscan_api_key_here

# 扫描配置
SCAN_INTERVAL=30000
GAS_LIMIT=300000
GAS_PRICE=5000000000

# 日志配置
LOG_LEVEL=info
MAX_RETRIES=3
RETRY_DELAY=5000
```

### 3. 配置监控用户

编辑 `config/config.json`，添加需要监控的用户地址：

```json
{
	"monitorUsers": ["0x1234567890123456789012345678901234567890"]
}
```

### 4. 部署合约

```bash
# 编译合约
npm run compile

# 部署到BSC主网
npm run deploy:contract
```

**重要**: 部署完成后，将输出的合约地址更新到 `.env` 文件中的 `COLLECTOR_CONTRACT_ADDRESS`。

### 5. 启动监控脚本

```bash
# 使用PM2启动
npm start

# 查看状态
npm run status

# 查看日志
npm run logs
```

## 环境变量说明

| 变量名                       | 说明             | 必需 | 默认值        |
| ---------------------------- | ---------------- | ---- | ------------- |
| `PRIVATE_KEY`                | 管理员私钥       | ✅   | -             |
| `COLLECTOR_CONTRACT_ADDRESS` | 收集器合约地址   | ✅   | -             |
| `RPC_URL`                    | BSC RPC 节点地址 | ❌   | BSC 主网 RPC  |
| `USDT_CONTRACT_ADDRESS`      | USDT 合约地址    | ❌   | BSC 主网 USDT |
| `ADMIN_ADDRESS`              | 管理员地址       | ❌   | 从私钥推导    |
| `SCAN_INTERVAL`              | 扫描间隔(毫秒)   | ❌   | 30000         |
| `BSCSCAN_API_KEY`            | BSCScan API 密钥 | ❌   | -             |

## 合约接口

### 管理员功能

```solidity
// 收集单个用户USDT
function collectFunds(address user) external onlyAdmin

// 批量收集多个用户USDT
function collectFundsBatch(address[] calldata users) external onlyAdmin

// 修改管理员
function changeAdmin(address newAdmin) external onlyAdmin

// 设置收款人
function setRecipient(address newRecipient) external onlyAdmin
```

### 查询功能

```solidity
// 获取用户余额和授权信息
function getUserInfo(address user) external view returns (uint256 balance, uint256 allowance)

// 查看当前管理员
function admin() external view returns (address)

// 查看当前收款人
function recipient() external view returns (address)
```

## 用户授权步骤

用户需要先授权 USDT 给合约地址：

```javascript
// 用户调用USDT合约的approve方法
await usdtContract.approve(collectorAddress, amount);
```

## PM2 管理命令

```bash
npm start      # 启动服务
npm stop       # 停止服务
npm restart    # 重启服务
npm run status # 查看状态
npm run logs   # 查看日志
npm run monit  # 监控面板
npm run delete # 删除服务
```

### PM2 定时重启机制

系统使用 PM2 的定时重启功能，而不是在代码中实现定时循环：

-   **脚本行为**: 每次启动执行一次完整扫描后自动退出
-   **重启频率**: 每小时自动重启一次（可在`ecosystem.config.js`中调整）
-   **优势**:
    -   避免长时间运行导致的内存泄漏
    -   每次都是全新的执行环境
    -   更容易监控和管理
    -   自动错误恢复

### 调整扫描频率

如需修改扫描频率，编辑`ecosystem.config.js`中的`cron_restart`参数：

```javascript
// 每小时重启一次（默认）
cron_restart: "0 * * * *";

// 每30秒重启一次
cron_restart: "*/30 * * * * *";

// 每1分钟重启一次
cron_restart: "0 * * * * *";

// 每5分钟重启一次
cron_restart: "0 */5 * * * *";
```

## 安全注意事项

1. **私钥安全**:

    - 妥善保管 `.env` 文件中的私钥
    - 不要将 `.env` 文件提交到代码仓库
    - 建议使用硬件钱包或多重签名

2. **权限管理**:

    - 定期检查合约管理员和收款人设置
    - 监控合约事件确保正常运行

3. **测试建议**:
    - 建议先在 BSC 测试网测试
    - 小额测试确认功能正常

## BSC 网络信息

-   **主网 RPC**: https://bsc-dataseed1.binance.org/
-   **USDT 合约**: 0x55d398326f99059fF775485246999027B3197955
-   **链 ID**: 56
-   **测试网 RPC**: https://data-seed-prebsc-1-s1.binance.org:8545/
-   **测试网链 ID**: 97

## 故障排除

1. **权限错误**: 确保 `PRIVATE_KEY` 对应的地址是合约管理员
2. **授权不足**: 用户需要先授权足够的 USDT 额度给合约
3. **网络错误**: 检查 `RPC_URL` 配置是否正确
4. **Gas 不足**: 确保管理员账户有足够的 BNB 支付 Gas 费用
5. **合约地址错误**: 确保 `COLLECTOR_CONTRACT_ADDRESS` 配置正确

## 文件结构

```
auto-transfer/
├── contracts/
│   └── VIP_USDTCollector.sol     # 智能合约
├── scripts/
│   ├── deploy.js                 # 部署脚本
│   └── autoCollector.js          # 监控脚本
├── config/
│   └── config.json               # 监控用户配置
├── logs/                         # 日志目录
├── .env                          # 环境变量 (需要创建)
├── env.example                   # 环境变量模板
├── .gitignore                    # Git忽略文件
├── ecosystem.config.js           # PM2配置
├── hardhat.config.js            # Hardhat配置
├── package.json                 # 项目依赖
└── README.md                    # 使用说明
```
