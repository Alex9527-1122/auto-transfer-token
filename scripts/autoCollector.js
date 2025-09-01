require("dotenv").config();
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

class USDTCollector {
	constructor() {
		this.config = this.loadConfig();
		this.provider = new ethers.JsonRpcProvider(this.config.rpcUrl);
		this.wallet = new ethers.Wallet(this.config.privateKey, this.provider);

		// 合约ABI (只包含需要的方法)
		this.contractABI = ["function collectFunds(address user) external", "function collectFundsBatch(address[] calldata users) external", "function getUserInfo(address user) external view returns (uint256 balance, uint256 allowance)", "function changeAdmin(address newAdmin) external", "function setRecipient(address newRecipient) external", "function admin() external view returns (address)", "function recipient() external view returns (address)", "event FundsCollected(address indexed user, uint256 amount, address indexed recipient)"];

		this.collectorContract = new ethers.Contract(this.config.collectorAddress, this.contractABI, this.wallet);

		this.usdtContract = new ethers.Contract(this.config.usdtAddress, ["function balanceOf(address owner) external view returns (uint256)", "function allowance(address owner, address spender) external view returns (uint256)"], this.provider);
	}

	loadConfig() {
		try {
			// 从环境变量读取配置
			const config = {
				network: process.env.NETWORK || "bsc",
				rpcUrl: process.env.RPC_URL || "https://bsc-dataseed1.binance.org/",
				chainId: parseInt(process.env.CHAIN_ID) || 56,
				collectorAddress: process.env.COLLECTOR_CONTRACT_ADDRESS,
				usdtAddress: process.env.USDT_CONTRACT_ADDRESS || "0x55d398326f99059fF775485246999027B3197955",
				privateKey: process.env.PRIVATE_KEY,
				adminAddress: process.env.ADMIN_ADDRESS,
				logLevel: process.env.LOG_LEVEL || "info",
				maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
				retryDelay: parseInt(process.env.RETRY_DELAY) || 5000,
			};

			// 从config.json读取监控用户列表
			const configPath = path.join(__dirname, "../config/config.json");
			const fileConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
			config.monitorUsers = fileConfig.monitorUsers || [];

			// 验证必需的配置
			if (!config.privateKey) {
				throw new Error("PRIVATE_KEY 环境变量未设置");
			}
			if (!config.collectorAddress) {
				throw new Error("COLLECTOR_CONTRACT_ADDRESS 环境变量未设置");
			}
			if (config.monitorUsers.length === 0) {
				throw new Error("config.json 中未配置监控用户列表");
			}

			console.log("配置加载成功");
			console.log(`网络: ${config.network}`);
			console.log(`监控用户数量: ${config.monitorUsers.length}`);

			return config;
		} catch (error) {
			console.error("加载配置失败:", error.message);
			process.exit(1);
		}
	}

	async start() {
		console.log("启动USDT自动收集器...");
		console.log("合约地址:", this.config.collectorAddress);
		console.log("管理员地址:", this.wallet.address);

		// 验证管理员权限
		try {
			const admin = await this.collectorContract.admin();
			const recipient = await this.collectorContract.recipient();
			console.log("合约管理员:", admin);
			console.log("收款人地址:", recipient);

			if (admin.toLowerCase() !== this.wallet.address.toLowerCase()) {
				console.error("错误: 当前钱包不是合约管理员");
				process.exit(1);
			}
		} catch (error) {
			console.error("验证管理员权限失败:", error.message);
			process.exit(1);
		}

		// 执行一次扫描
		await this.scanAndCollect();

		// 扫描完成后退出，由PM2负责重启
		console.log("扫描完成，程序退出");
		process.exit(0);
	}

	async scanAndCollect() {
		const timestamp = new Date().toISOString();
		console.log(`[${timestamp}] 开始扫描...`);

		try {
			// 获取所有监控的用户地址
			const users = this.config.monitorUsers;
			console.log(`监控用户列表: ${users.join(", ")}`);

			let totalCollected = 0n;
			let successCount = 0;

			for (const userAddress of users) {
				console.log(`\n正在扫描用户: ${userAddress}`);

				try {
					// 先检查用户余额和授权
					const balance = await this.usdtContract.balanceOf(userAddress);
					const allowance = await this.usdtContract.allowance(userAddress, this.config.collectorAddress);

					console.log(`  余额: ${ethers.formatUnits(balance, 18)} USDT`);
					console.log(`  授权额度: ${ethers.formatUnits(allowance, 18)} USDT`);

					const result = await this.checkAndCollectUser(userAddress);
					if (result.success) {
						successCount++;
						totalCollected += result.amount;
						console.log(`  ✓ 成功收集: ${ethers.formatUnits(result.amount, 18)} USDT`);
					} else {
						console.log(`  ✗ 收集失败: ${result.reason}`);
					}
				} catch (error) {
					console.error(`  ✗ 处理用户时出错: ${error.message}`);
				}

				// 添加延迟避免请求过快
				await this.sleep(1000);
			}

			console.log(`\n========== 扫描结果 ==========`);
			if (successCount > 0) {
				console.log(`成功收集 ${successCount} 个用户，总计 ${ethers.formatUnits(totalCollected, 18)} USDT`);
			} else {
				console.log(`没有可收集的USDT`);
			}
			console.log(`================================\n`);
		} catch (error) {
			console.error("扫描过程中发生错误:", error.message);
		}
	}

	async checkAndCollectUser(userAddress) {
		try {
			// 检查用户USDT余额
			const balance = await this.usdtContract.balanceOf(userAddress);

			if (balance === 0n) {
				return { success: false, amount: 0n, reason: "余额为0" };
			}

			// 检查授权额度
			const allowance = await this.usdtContract.allowance(userAddress, this.config.collectorAddress);

			if (allowance < balance) {
				return { success: false, amount: 0n, reason: "授权额度不足" };
			}

			// 执行收集 (直接转给收款人)
			const tx = await this.collectorContract.collectFunds(userAddress);
			const receipt = await tx.wait();

			// 查找收集事件
			const event = receipt.logs?.find((log) => {
				try {
					const parsed = this.collectorContract.interface.parseLog(log);
					return parsed.name === "FundsCollected";
				} catch {
					return false;
				}
			});

			if (event) {
				const parsed = this.collectorContract.interface.parseLog(event);
				const collectedAmount = parsed.args.amount;
				return { success: true, amount: collectedAmount };
			}

			return { success: false, amount: 0n, reason: "未找到收集事件" };
		} catch (error) {
			throw new Error(`检查用户失败: ${error.message}`);
		}
	}

	async getRecipient() {
		try {
			const recipient = await this.collectorContract.recipient();
			return recipient;
		} catch (error) {
			console.error("获取收款人地址失败:", error.message);
			return "0x0000000000000000000000000000000000000000";
		}
	}

	async setRecipient(newRecipient) {
		try {
			const tx = await this.collectorContract.setRecipient(newRecipient);
			const receipt = await tx.wait();
			console.log(`成功设置收款人为: ${newRecipient}`);
			return receipt;
		} catch (error) {
			console.error("设置收款人失败:", error.message);
			throw error;
		}
	}

	async changeAdmin(newAdmin) {
		try {
			const tx = await this.collectorContract.changeAdmin(newAdmin);
			const receipt = await tx.wait();
			console.log(`成功变更管理员为: ${newAdmin}`);
			return receipt;
		} catch (error) {
			console.error("变更管理员失败:", error.message);
			throw error;
		}
	}

	sleep(ms) {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}
}

// 主程序
async function main() {
	const collector = new USDTCollector();

	try {
		await collector.start();
	} catch (error) {
		console.error("启动失败:", error.message);
		process.exit(1);
	}
}

// 如果直接运行此脚本
if (require.main === module) {
	main().catch(console.error);
}

module.exports = USDTCollector;
