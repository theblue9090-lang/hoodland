// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {HoodGold} from "./HoodGold.sol";
import {HoodlandItems} from "./HoodlandItems.sol";
import {HoodlandLand} from "./HoodlandLand.sol";
import {GameTypes} from "./libraries/GameTypes.sol";

/// @title Marketplace
/// @notice Where players spend GOLD on seeds, feed, livestock, tools, clothing and
///         land — and sell their harvested produce back for GOLD.
/// @dev The marketplace holds GAME_ROLE on GOLD, Items and Land, so it can burn a
///      buyer's GOLD and mint them goods atomically without ERC-20/1155 approvals.
contract Marketplace is Ownable {
    HoodGold public immutable gold;
    HoodlandItems public immutable items;
    HoodlandLand public immutable land;

    struct ItemListing {
        uint256 price; // GOLD (wei) per unit
        bool active;
        bool exists;
    }

    struct LandListing {
        GameTypes.LandZone zone;
        uint32 capacity;
        uint256 price;
        bool active;
        bool exists;
    }

    mapping(uint256 => ItemListing) public itemListings; // itemId => listing
    mapping(uint256 => uint256) public sellPrice; // produce itemId => GOLD buyback per unit
    mapping(uint256 => LandListing) public landListings; // landListingId => listing

    uint256[] private _listedItemIds;
    uint256[] private _sellableItemIds;
    uint256 public landListingCount;

    event ItemListed(uint256 indexed itemId, uint256 price, bool active);
    event SellPriceSet(uint256 indexed itemId, uint256 price);
    event LandListed(uint256 indexed listingId, GameTypes.LandZone zone, uint32 capacity, uint256 price);
    event LandListingActiveSet(uint256 indexed listingId, bool active);
    event ItemPurchased(address indexed buyer, uint256 indexed itemId, uint256 amount, uint256 cost);
    event LandPurchased(address indexed buyer, uint256 indexed listingId, uint256 tokenId, uint256 cost);
    event ProduceSold(address indexed seller, uint256 indexed itemId, uint256 amount, uint256 payout);

    error NotListed();
    error NotActive();
    error ZeroAmount();
    error NotSellable();
    error UnknownItem();
    error NotProduce();

    constructor(HoodGold gold_, HoodlandItems items_, HoodlandLand land_, address owner_) Ownable(owner_) {
        gold = gold_;
        items = items_;
        land = land_;
    }

    // ---------------------------------------------------------------------
    // Admin: configure the shop
    // ---------------------------------------------------------------------

    /// @notice List (or re-price) an item for sale. Price is GOLD per unit.
    function setItemListing(uint256 itemId, uint256 price, bool active) external onlyOwner {
        if (!items.exists(itemId)) revert UnknownItem();
        ItemListing storage l = itemListings[itemId];
        if (!l.exists) {
            l.exists = true;
            _listedItemIds.push(itemId);
        }
        l.price = price;
        l.active = active;
        emit ItemListed(itemId, price, active);
    }

    /// @notice Set the GOLD buyback price for a produce item. Zero disables buyback.
    function setSellPrice(uint256 itemId, uint256 price) external onlyOwner {
        if (!items.exists(itemId)) revert UnknownItem();
        if (items.categoryOf(itemId) != GameTypes.ItemCategory.PRODUCE) revert NotProduce();
        if (sellPrice[itemId] == 0 && price != 0) {
            _sellableItemIds.push(itemId);
        }
        sellPrice[itemId] = price;
        emit SellPriceSet(itemId, price);
    }

    /// @notice Add a purchasable land parcel type. Returns its listing id.
    function addLandListing(
        GameTypes.LandZone zone,
        uint32 capacity,
        uint256 price
    ) external onlyOwner returns (uint256 listingId) {
        listingId = ++landListingCount;
        landListings[listingId] = LandListing({
            zone: zone,
            capacity: capacity,
            price: price,
            active: true,
            exists: true
        });
        emit LandListed(listingId, zone, capacity, price);
    }

    function setLandListingActive(uint256 listingId, bool active) external onlyOwner {
        LandListing storage l = landListings[listingId];
        if (!l.exists) revert NotListed();
        l.active = active;
        emit LandListingActiveSet(listingId, active);
    }

    // ---------------------------------------------------------------------
    // Player actions
    // ---------------------------------------------------------------------

    /// @notice Buy `amount` units of an item, paying GOLD.
    function buyItem(uint256 itemId, uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        ItemListing memory l = itemListings[itemId];
        if (!l.exists) revert NotListed();
        if (!l.active) revert NotActive();
        uint256 cost = l.price * amount;
        gold.gameBurn(msg.sender, cost);
        items.gameMint(msg.sender, itemId, amount);
        emit ItemPurchased(msg.sender, itemId, amount, cost);
    }

    /// @notice Buy a land parcel, paying GOLD.
    function buyLand(uint256 listingId) external returns (uint256 tokenId) {
        LandListing memory l = landListings[listingId];
        if (!l.exists) revert NotListed();
        if (!l.active) revert NotActive();
        gold.gameBurn(msg.sender, l.price);
        tokenId = land.gameMint(msg.sender, l.zone, l.capacity);
        emit LandPurchased(msg.sender, listingId, tokenId, l.price);
    }

    /// @notice Sell harvested produce for GOLD.
    function sellProduce(uint256 itemId, uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        uint256 unit = sellPrice[itemId];
        if (unit == 0) revert NotSellable();
        uint256 payout = unit * amount;
        items.gameBurn(msg.sender, itemId, amount); // reverts if seller lacks the produce
        gold.gameMint(msg.sender, payout);
        emit ProduceSold(msg.sender, itemId, amount, payout);
    }

    // ---------------------------------------------------------------------
    // Views (for the shop UI)
    // ---------------------------------------------------------------------

    function listedItemIds() external view returns (uint256[] memory) {
        return _listedItemIds;
    }

    function sellableItemIds() external view returns (uint256[] memory) {
        return _sellableItemIds;
    }

    function allLandListingIds() external view returns (uint256[] memory ids) {
        ids = new uint256[](landListingCount);
        for (uint256 i = 0; i < landListingCount; i++) {
            ids[i] = i + 1;
        }
    }
}
