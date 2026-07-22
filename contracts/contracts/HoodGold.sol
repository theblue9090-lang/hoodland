// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title HoodGold
/// @notice GOLD is the in-game currency of Hoodland. Players earn it by selling
///         produce at the marketplace and spend it buying seeds, feed, animals,
///         tools, clothing and land.
/// @dev Minting and burning are restricted to trusted game contracts (the engine
///      and the marketplace) which hold GAME_ROLE. This closed-loop, operator-minted
///      model avoids per-transaction ERC20 approvals for a smoother game UX.
contract HoodGold is ERC20, AccessControl {
    bytes32 public constant GAME_ROLE = keccak256("GAME_ROLE");

    constructor(address admin) ERC20("Hoodland Gold", "GOLD") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    /// @notice Mint GOLD to a player. Restricted to game contracts.
    function gameMint(address to, uint256 amount) external onlyRole(GAME_ROLE) {
        _mint(to, amount);
    }

    /// @notice Burn GOLD from a player (e.g. on a marketplace purchase). Restricted to game contracts.
    function gameBurn(address from, uint256 amount) external onlyRole(GAME_ROLE) {
        _burn(from, amount);
    }
}
