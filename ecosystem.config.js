module.exports = {
	apps: [
		{
			name: "usdt-collector",
			script: "./scripts/autoCollector.js",
			instances: 1,
			autorestart: true,
			watch: false,
			max_memory_restart: "1G",
			// 定时重启配置 - 每小时重启一次
			cron_restart: "0 * * * *",
			// 或者使用exp_backoff_restart_delay来设置重启延迟
			exp_backoff_restart_delay: 3600000,
			env: {
				NODE_ENV: "production",
				PORT: 3000,
			},
			env_production: {
				NODE_ENV: "production",
				PORT: 3000,
			},
			error_file: "./logs/err.log",
			out_file: "./logs/out.log",
			log_file: "./logs/combined.log",
			time: true,
			log_date_format: "YYYY-MM-DD HH:mm:ss Z",
			merge_logs: true,
			max_restarts: 10,
			min_uptime: "10s",
			restart_delay: 4000,
			kill_timeout: 5000,
			wait_ready: true,
			listen_timeout: 8000,
		},
	],
};
