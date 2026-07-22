// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {GameTypes} from "./libraries/GameTypes.sol";
import {HoodlandItems} from "./HoodlandItems.sol";

/// @title HoodlandCharacter
/// @notice A soulbound avatar NFT. Every player owns exactly one. Players may
///         freely restyle their base appearance for free, but wearing CLOTHING
///         requires actually owning the clothing item (bought at the marketplace).
/// @dev Survival stats live here so the NFT fully represents the avatar, but they
///      may only be written by the game engine (GAME_ROLE), which applies the
///      time/weather based decay logic.
contract HoodlandCharacter is ERC721, AccessControl {
    bytes32 public constant GAME_ROLE = keccak256("GAME_ROLE");

    HoodlandItems public immutable items;

    uint256 private _nextId = 1;

    mapping(address => uint256) private _tokenOf; // owner => tokenId (0 = none)
    mapping(uint256 => string) private _names;
    mapping(uint256 => GameTypes.Appearance) private _appearance;
    mapping(uint256 => GameTypes.Survival) private _survival;
    // tokenId => clothing slot => equipped itemId
    mapping(uint256 => mapping(uint8 => uint256)) private _equipped;

    event CharacterCreated(address indexed owner, uint256 indexed tokenId, string name);
    event AppearanceChanged(uint256 indexed tokenId);
    event NameChanged(uint256 indexed tokenId, string name);
    event Equipped(uint256 indexed tokenId, GameTypes.ClothingSlot slot, uint256 itemId);
    event Unequipped(uint256 indexed tokenId, GameTypes.ClothingSlot slot);
    event SurvivalUpdated(uint256 indexed tokenId, uint16 health, uint16 satiety, uint16 energy);

    error AlreadyHasCharacter();
    error NotCharacterOwner();
    error NoCharacter();
    error InvalidSlot();
    error NotClothing();
    error SlotMismatch();
    error DoNotOwnItem();
    error Soulbound();

    constructor(HoodlandItems items_, address admin) ERC721("Hoodland Character", "HOOD-CHAR") {
        items = items_;
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ---------------------------------------------------------------------
    // Minting (via the engine)
    // ---------------------------------------------------------------------

    /// @notice Mint the caller's account a character. One per address, forever.
    function mintFor(
        address to,
        string calldata name,
        GameTypes.Appearance calldata look
    ) external onlyRole(GAME_ROLE) returns (uint256 tokenId) {
        if (_tokenOf[to] != 0) revert AlreadyHasCharacter();
        tokenId = _nextId++;
        _tokenOf[to] = tokenId;
        _names[tokenId] = name;
        _appearance[tokenId] = look;
        _survival[tokenId] = GameTypes.Survival({
            health: 100,
            satiety: 80,
            energy: 100,
            lastUpdate: uint64(block.timestamp),
            exists: true
        });
        _safeMint(to, tokenId);
        emit CharacterCreated(to, tokenId, name);
    }

    // ---------------------------------------------------------------------
    // Cosmetic customization (owner, free)
    // ---------------------------------------------------------------------

    function setAppearance(GameTypes.Appearance calldata look) external {
        uint256 tokenId = _ownedTokenOrRevert(msg.sender);
        _appearance[tokenId] = look;
        emit AppearanceChanged(tokenId);
    }

    function setName(string calldata name) external {
        uint256 tokenId = _ownedTokenOrRevert(msg.sender);
        _names[tokenId] = name;
        emit NameChanged(tokenId, name);
    }

    /// @notice Wear a clothing item. Requires owning at least one of it.
    function equip(GameTypes.ClothingSlot slot, uint256 itemId) external {
        if (slot == GameTypes.ClothingSlot.NONE) revert InvalidSlot();
        uint256 tokenId = _ownedTokenOrRevert(msg.sender);
        GameTypes.ItemInfo memory info = items.itemInfo(itemId);
        if (info.category != GameTypes.ItemCategory.CLOTHING) revert NotClothing();
        if (info.slot != slot) revert SlotMismatch();
        if (items.balanceOf(msg.sender, itemId) == 0) revert DoNotOwnItem();
        _equipped[tokenId][uint8(slot)] = itemId;
        emit Equipped(tokenId, slot, itemId);
    }

    function unequip(GameTypes.ClothingSlot slot) external {
        if (slot == GameTypes.ClothingSlot.NONE) revert InvalidSlot();
        uint256 tokenId = _ownedTokenOrRevert(msg.sender);
        _equipped[tokenId][uint8(slot)] = 0;
        emit Unequipped(tokenId, slot);
    }

    // ---------------------------------------------------------------------
    // Survival stats (engine only)
    // ---------------------------------------------------------------------

    function setSurvival(uint256 tokenId, GameTypes.Survival calldata s) external onlyRole(GAME_ROLE) {
        _survival[tokenId] = s;
        emit SurvivalUpdated(tokenId, s.health, s.satiety, s.energy);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    function hasCharacter(address who) external view returns (bool) {
        return _tokenOf[who] != 0;
    }

    function tokenOf(address who) external view returns (uint256) {
        return _tokenOf[who];
    }

    function nameOf(uint256 tokenId) external view returns (string memory) {
        return _names[tokenId];
    }

    function appearanceOf(uint256 tokenId) external view returns (GameTypes.Appearance memory) {
        return _appearance[tokenId];
    }

    function survivalOf(uint256 tokenId) external view returns (GameTypes.Survival memory) {
        return _survival[tokenId];
    }

    function equippedItem(uint256 tokenId, GameTypes.ClothingSlot slot) external view returns (uint256) {
        return _equipped[tokenId][uint8(slot)];
    }

    /// @notice Returns the equipped itemId for slots 1..5 (index 0 is unused).
    function loadout(uint256 tokenId) external view returns (uint256[6] memory out) {
        for (uint8 s = 1; s <= 5; s++) {
            out[s] = _equipped[tokenId][s];
        }
    }

    /// @notice Total cold protection from currently-worn clothing that is still owned.
    /// @dev Selling an equipped item removes its warmth benefit, preventing exploits.
    function totalWarmth(uint256 tokenId) external view returns (uint256 warmth) {
        address owner_ = _ownerOf(tokenId);
        for (uint8 s = 1; s <= 5; s++) {
            uint256 itemId = _equipped[tokenId][s];
            if (itemId != 0 && items.balanceOf(owner_, itemId) > 0) {
                warmth += items.itemInfo(itemId).warmth;
            }
        }
    }

    // ---------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------

    function _ownedTokenOrRevert(address who) private view returns (uint256 tokenId) {
        tokenId = _tokenOf[who];
        if (tokenId == 0) revert NoCharacter();
    }

    /// @dev Characters are soulbound: mint and burn only, never transferred.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) revert Soulbound();
        return super._update(to, tokenId, auth);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
