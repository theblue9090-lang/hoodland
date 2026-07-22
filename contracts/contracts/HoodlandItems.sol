// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC1155} from "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {GameTypes} from "./libraries/GameTypes.sol";

/// @title HoodlandItems
/// @notice The unified inventory for Hoodland: seeds, feed, produce, tools,
///         clothing and livestock all live here as ERC-1155 token ids.
/// @dev Item definitions are admin-configured. Trusted game contracts (the engine
///      and the marketplace) hold GAME_ROLE and may mint items to / burn items from
///      players directly, which lets purchases and harvests happen without the
///      player having to pre-approve an operator.
contract HoodlandItems is ERC1155, AccessControl {
    bytes32 public constant GAME_ROLE = keccak256("GAME_ROLE");

    /// @dev itemId => static definition.
    mapping(uint256 => GameTypes.ItemInfo) private _items;

    /// @dev Every registered item id, for off-chain enumeration.
    uint256[] private _itemIds;

    event ItemRegistered(uint256 indexed id, GameTypes.ItemCategory category, string name);

    error ItemNotRegistered(uint256 id);
    error InvalidCategory();

    constructor(string memory baseUri, address admin) ERC1155(baseUri) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ---------------------------------------------------------------------
    // Admin: item registry
    // ---------------------------------------------------------------------

    /// @notice Register or update an item definition.
    function registerItem(uint256 id, GameTypes.ItemInfo calldata info) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (info.category == GameTypes.ItemCategory.NONE) revert InvalidCategory();
        if (!_items[id].exists) {
            _itemIds.push(id);
        }
        GameTypes.ItemInfo storage stored = _items[id];
        stored.category = info.category;
        stored.slot = info.slot;
        stored.growTime = info.growTime;
        stored.yieldItemId = info.yieldItemId;
        stored.yieldAmount = info.yieldAmount;
        stored.nutrition = info.nutrition;
        stored.cooldown = info.cooldown;
        stored.warmth = info.warmth;
        stored.name = info.name;
        stored.exists = true;
        emit ItemRegistered(id, info.category, info.name);
    }

    function setURI(string calldata newUri) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _setURI(newUri);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    function itemInfo(uint256 id) external view returns (GameTypes.ItemInfo memory) {
        if (!_items[id].exists) revert ItemNotRegistered(id);
        return _items[id];
    }

    function exists(uint256 id) external view returns (bool) {
        return _items[id].exists;
    }

    function categoryOf(uint256 id) external view returns (GameTypes.ItemCategory) {
        return _items[id].category;
    }

    function allItemIds() external view returns (uint256[] memory) {
        return _itemIds;
    }

    function totalItemTypes() external view returns (uint256) {
        return _itemIds.length;
    }

    // ---------------------------------------------------------------------
    // Game hooks (trusted contracts only)
    // ---------------------------------------------------------------------

    function gameMint(address to, uint256 id, uint256 amount) external onlyRole(GAME_ROLE) {
        if (!_items[id].exists) revert ItemNotRegistered(id);
        _mint(to, id, amount, "");
    }

    function gameMintBatch(
        address to,
        uint256[] calldata ids,
        uint256[] calldata amounts
    ) external onlyRole(GAME_ROLE) {
        for (uint256 i = 0; i < ids.length; i++) {
            if (!_items[ids[i]].exists) revert ItemNotRegistered(ids[i]);
        }
        _mintBatch(to, ids, amounts, "");
    }

    function gameBurn(address from, uint256 id, uint256 amount) external onlyRole(GAME_ROLE) {
        _burn(from, id, amount);
    }

    // ---------------------------------------------------------------------
    // Overrides
    // ---------------------------------------------------------------------

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC1155, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
