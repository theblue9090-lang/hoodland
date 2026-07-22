// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721Enumerable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {GameTypes} from "./libraries/GameTypes.sol";

/// @title HoodlandLand
/// @notice Zoned land parcels players buy to expand their homestead. A GARDEN
///         parcel adds crop plots, a PASTURE parcel adds livestock capacity and a
///         FOREST parcel boosts foraging yields.
/// @dev Each parcel carries a `capacity`. Per-owner totals per zone are cached in
///      `zoneUnits` and kept correct across mint/transfer/burn so the engine can
///      read a player's capacity in O(1).
contract HoodlandLand is ERC721Enumerable, AccessControl {
    bytes32 public constant GAME_ROLE = keccak256("GAME_ROLE");

    struct LandInfo {
        GameTypes.LandZone zone;
        uint32 capacity;
    }

    uint256 private _nextId = 1;
    mapping(uint256 => LandInfo) private _land;
    // owner => zone => summed capacity
    mapping(address => mapping(uint8 => uint256)) private _zoneUnits;

    event LandMinted(address indexed to, uint256 indexed tokenId, GameTypes.LandZone zone, uint32 capacity);

    constructor(address admin) ERC721("Hoodland Land", "HOOD-LAND") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    /// @notice Mint a land parcel to a player. Called by the marketplace.
    function gameMint(
        address to,
        GameTypes.LandZone zone,
        uint32 capacity
    ) external onlyRole(GAME_ROLE) returns (uint256 tokenId) {
        tokenId = _nextId++;
        _land[tokenId] = LandInfo({zone: zone, capacity: capacity}); // set before mint so _update sees it
        _safeMint(to, tokenId);
        emit LandMinted(to, tokenId, zone, capacity);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    function landInfo(uint256 tokenId) external view returns (LandInfo memory) {
        return _land[tokenId];
    }

    /// @notice Total capacity a player controls in a given zone.
    function zoneUnits(address owner_, GameTypes.LandZone zone) external view returns (uint256) {
        return _zoneUnits[owner_][uint8(zone)];
    }

    /// @notice All land token ids owned by an address (for dashboards).
    function tokensOfOwner(address owner_) external view returns (uint256[] memory ids) {
        uint256 count = balanceOf(owner_);
        ids = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            ids[i] = tokenOfOwnerByIndex(owner_, i);
        }
    }

    // ---------------------------------------------------------------------
    // Overrides
    // ---------------------------------------------------------------------

    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721Enumerable)
        returns (address)
    {
        address from = super._update(to, tokenId, auth);
        LandInfo memory info = _land[tokenId];
        if (from != address(0)) {
            _zoneUnits[from][uint8(info.zone)] -= info.capacity;
        }
        if (to != address(0)) {
            _zoneUnits[to][uint8(info.zone)] += info.capacity;
        }
        return from;
    }

    function _increaseBalance(address account, uint128 value)
        internal
        override(ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721Enumerable, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
