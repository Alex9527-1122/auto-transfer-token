require("dotenv").config();
const { ethers } = require("hardhat");

async function main() {
	console.log("开始部署VIP_USDTCollector合约...");

	// 获取部署账户
	const [deployer] = await ethers.getSigners();
	console.log("部署账户:", deployer.address);
	console.log("账户余额:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)));

	// 从环境变量获取配置
	const USDT_ADDRESS = process.env.USDT_CONTRACT_ADDRESS || "0x55d398326f99059fF775485246999027B3197955";
	const RECIPIENT_ADDRESS = process.env.ADMIN_ADDRESS || deployer.address;

	console.log("USDT合约地址:", USDT_ADDRESS);
	console.log("收款人地址:", RECIPIENT_ADDRESS);

	// 部署合约
	const USDTCollector = await ethers.getContractFactory("VIP_USDTCollector");
	const collector = await USDTCollector.deploy(USDT_ADDRESS, RECIPIENT_ADDRESS);

	await collector.waitForDeployment();

	console.log("VIP_USDTCollector合约已部署到:", await collector.getAddress());
	console.log("管理员地址:", await collector.admin());
	console.log("收款人地址:", await collector.recipient());

	console.log("\n请将以下地址添加到环境变量：");
	console.log("COLLECTOR_CONTRACT_ADDRESS=" + (await collector.getAddress()));

	// 验证合约
	console.log("\n开始验证合约...");
	try {
		await hre.run("verify:verify", {
			address: await collector.getAddress(),
			constructorArguments: [USDT_ADDRESS, RECIPIENT_ADDRESS],
		});
		console.log("合约验证成功!");
	} catch (error) {
		console.log("合约验证失败:", error.message);
	}
}

main()
	.then(() => process.exit(0))
	.catch((error) => {
		console.error(error);
		process.exit(1);
	});
