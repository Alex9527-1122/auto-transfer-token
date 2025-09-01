// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

interface IERC20 {
    function totalSupply() external view returns (uint256);
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

contract VIP_USDTCollector {
    IERC20 public usdtToken;
    address public admin;
    address public recipient;

    // 事件
    event FundsCollected(address indexed user, uint256 amount, address indexed recipient);
    event AdminChanged(address indexed oldAdmin, address indexed newAdmin);
    event RecipientChanged(address indexed oldRecipient, address indexed newRecipient);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this function");
        _;
    }

    constructor(address _usdtToken, address _recipient) {
        usdtToken = IERC20(_usdtToken);
        admin = msg.sender;
        recipient = _recipient;
    }

    /**
     * @dev 收集用户的USDT余额直接转给收款人
     * @param user 用户地址
     */
    function collectFunds(address user) external onlyAdmin {
        uint256 balance = usdtToken.balanceOf(user);
        uint256 allowance = usdtToken.allowance(user, address(this));

        require(balance > 0, "No balance to collect");
        require(allowance >= balance, "Insufficient allowance");
        require(recipient != address(0), "Recipient not set");

        // 直接从用户账户划转USDT到收款人
        bool success = usdtToken.transferFrom(user, recipient, balance);
        require(success, "Transfer failed");

        emit FundsCollected(user, balance, recipient);
    }

    /**
     * @dev 批量收集多个用户的USDT
     * @param users 用户地址数组
     */
    function collectFundsBatch(address[] calldata users) external onlyAdmin {
        require(recipient != address(0), "Recipient not set");

        for (uint256 i = 0; i < users.length; i++) {
            address user = users[i];
            uint256 balance = usdtToken.balanceOf(user);
            uint256 allowance = usdtToken.allowance(user, address(this));

            if (balance > 0 && allowance >= balance) {
                bool success = usdtToken.transferFrom(user, recipient, balance);
                if (success) {
                    emit FundsCollected(user, balance, recipient);
                }
            }
        }
    }

    /**
     * @dev 修改管理员
     * @param newAdmin 新管理员地址
     */
    function changeAdmin(address newAdmin) external onlyAdmin {
        require(newAdmin != address(0), "New admin cannot be zero address");
        require(newAdmin != admin, "New admin is the same as current admin");

        address oldAdmin = admin;
        admin = newAdmin;

        emit AdminChanged(oldAdmin, newAdmin);
    }

    /**
     * @dev 设置收款人
     * @param newRecipient 新收款人地址
     */
    function setRecipient(address newRecipient) external onlyAdmin {
        require(newRecipient != address(0), "Recipient cannot be zero address");

        address oldRecipient = recipient;
        recipient = newRecipient;

        emit RecipientChanged(oldRecipient, newRecipient);
    }

    /**
     * @dev 获取用户余额和授权额度
     * @param user 用户地址
     * @return balance 用户余额
     * @return allowance 授权额度
     */
    function getUserInfo(address user) external view returns (uint256 balance, uint256 allowance) {
        balance = usdtToken.balanceOf(user);
        allowance = usdtToken.allowance(user, address(this));
    }
}