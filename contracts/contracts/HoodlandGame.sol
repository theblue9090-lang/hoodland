// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {HoodGold} from "./HoodGold.sol";
import {HoodlandItems} from "./HoodlandItems.sol";
import {HoodlandCharacter} from "./HoodlandCharacter.sol";
import {HoodlandLand} from "./HoodlandLand.sol";
import {Weather} from "./Weather.sol";
import {GameTypes} from "./libraries/GameTypes.sol";

/// @title HoodlandGame
/// @notice The gameplay engine. Coordinates character creation, the garden, the
///         ranch, the forest and the survival loop (satiety / energy / health),
///         all modulated by on-chain weather.
/// @dev Holds GAME_ROLE on GOLD, Items and Character. Data-driven: the admin wires
///      up which item ids represent wood/berries and the starter kit after the
///      item registry is populated, so the engine has no hard-coded content.
contract HoodlandGame is Ownable, ReentrancyGuard {
    HoodGold public immutable gold;
    HoodlandItems public immutable items;
    HoodlandCharacter public immutable character;
    HoodlandLand public immutable land;
    Weather public immutable weather;

    // --- Tunable economy / survival constants ---
    uint256 public constant BASE_GARDEN_PLOTS = 4;
    uint256 public constant BASE_PASTURE = 4;
    uint256 public constant BASE_WOOD = 2;

    uint16 public constant PLANT_ENERGY = 5;
    uint16 public constant HARVEST_ENERGY = 8;
    uint16 public constant FEED_ENERGY = 4;
    uint16 public constant COLLECT_ENERGY = 4;
    uint16 public constant FORAGE_ENERGY = 12;

    uint256 public constant SATIETY_DECAY_PER_HOUR = 4;
    uint256 public constant ENERGY_DECAY_PER_HOUR = 3;
    uint256 public constant HEALTH_DECAY_PER_HOUR = 5; // while starving
    uint256 public constant HEALTH_REGEN_PER_HOUR = 2; // while well-fed & rested

    uint256 public constant FORAGE_COOLDOWN = 1 hours;
    uint256 public constant FEED_WINDOW = 1 days; // animals must be fed within this window to produce

    // --- Admin-configured content pointers ---
    uint256 public woodItemId;
    uint256 public berryItemId;
    uint256 public forageBerryAmount = 1;
    uint256 public starterGold;
    uint256[] public starterItemIds;
    uint256[] public starterItemAmounts;

    // --- Player state ---
    struct Plot {
        uint32 seedItemId; // 0 = empty
        uint64 plantedAt;
    }
    struct Herd {
        uint64 lastFed;
        uint64 lastCollected;
    }
    // characterTokenId => plotIndex => Plot
    mapping(uint256 => mapping(uint256 => Plot)) private _plots;
    // characterTokenId => animalItemId => Herd
    mapping(uint256 => mapping(uint256 => Herd)) private _herds;
    // characterTokenId => last forage timestamp
    mapping(uint256 => uint64) public lastForaged;

    event CharacterOnboarded(address indexed player, uint256 indexed tokenId);
    event Planted(address indexed player, uint256 plotIndex, uint256 seedItemId);
    event Harvested(address indexed player, uint256 plotIndex, uint256 yieldItemId, uint256 amount);
    event Fed(address indexed player, uint256 animalItemId, uint256 feedItemId, uint256 amount);
    event Collected(address indexed player, uint256 animalItemId, uint256 productItemId, uint256 amount);
    event Foraged(address indexed player, uint256 woodAmount, uint256 berryAmount);
    event Ate(address indexed player, uint256 produceItemId, uint256 amount, uint16 satiety);
    event Rested(address indexed player, uint16 energy);
    event StarterKitUpdated(uint256 starterGold);

    error NoCharacter();
    error AlreadyOnboarded();
    error PlotOutOfRange();
    error PlotOccupied();
    error PlotEmpty();
    error NotSeed();
    error NotClothingProduce();
    error NotFeed();
    error NotAnimal();
    error NotProduce();
    error NotMature();
    error LowEnergy();
    error DoNotOwn();
    error ForestClosed();
    error ForageCooldown();
    error NotFed();
    error CollectCooldown();
    error ArrayMismatch();

    constructor(
        HoodGold gold_,
        HoodlandItems items_,
        HoodlandCharacter character_,
        HoodlandLand land_,
        Weather weather_,
        address owner_
    ) Ownable(owner_) {
        gold = gold_;
        items = items_;
        character = character_;
        land = land_;
        weather = weather_;
    }

    // ---------------------------------------------------------------------
    // Admin configuration
    // ---------------------------------------------------------------------

    function setForageItems(uint256 woodId, uint256 berryId, uint256 berryAmount) external onlyOwner {
        woodItemId = woodId;
        berryItemId = berryId;
        forageBerryAmount = berryAmount;
    }

    function setStarterKit(
        uint256 gold_,
        uint256[] calldata itemIds,
        uint256[] calldata amounts
    ) external onlyOwner {
        if (itemIds.length != amounts.length) revert ArrayMismatch();
        starterGold = gold_;
        starterItemIds = itemIds;
        starterItemAmounts = amounts;
        emit StarterKitUpdated(gold_);
    }

    // ---------------------------------------------------------------------
    // Onboarding
    // ---------------------------------------------------------------------

    /// @notice Create your character and receive the starter kit. One per address.
    function createCharacter(
        string calldata name,
        GameTypes.Appearance calldata look
    ) external nonReentrant returns (uint256 tokenId) {
        if (character.hasCharacter(msg.sender)) revert AlreadyOnboarded();
        tokenId = character.mintFor(msg.sender, name, look);
        if (starterGold > 0) {
            gold.gameMint(msg.sender, starterGold);
        }
        uint256 len = starterItemIds.length;
        for (uint256 i = 0; i < len; i++) {
            items.gameMint(msg.sender, starterItemIds[i], starterItemAmounts[i]);
        }
        emit CharacterOnboarded(msg.sender, tokenId);
    }

    // ---------------------------------------------------------------------
    // Garden
    // ---------------------------------------------------------------------

    function gardenCapacity(address player) public view returns (uint256) {
        return BASE_GARDEN_PLOTS + land.zoneUnits(player, GameTypes.LandZone.GARDEN);
    }

    function plant(uint256 plotIndex, uint256 seedItemId) external nonReentrant {
        uint256 tokenId = _tokenOf(msg.sender);
        if (plotIndex >= gardenCapacity(msg.sender)) revert PlotOutOfRange();
        if (_plots[tokenId][plotIndex].seedItemId != 0) revert PlotOccupied();

        GameTypes.ItemInfo memory info = items.itemInfo(seedItemId);
        if (info.category != GameTypes.ItemCategory.SEED) revert NotSeed();

        GameTypes.Survival memory s = _previewSurvival(tokenId);
        if (s.energy < PLANT_ENERGY) revert LowEnergy();

        items.gameBurn(msg.sender, seedItemId, 1);
        _plots[tokenId][plotIndex] = Plot({seedItemId: uint32(seedItemId), plantedAt: uint64(block.timestamp)});

        s.energy -= PLANT_ENERGY;
        character.setSurvival(tokenId, s);
        emit Planted(msg.sender, plotIndex, seedItemId);
    }

    function harvest(uint256 plotIndex) external nonReentrant {
        uint256 tokenId = _tokenOf(msg.sender);
        Plot memory plot = _plots[tokenId][plotIndex];
        if (plot.seedItemId == 0) revert PlotEmpty();

        GameTypes.ItemInfo memory info = items.itemInfo(plot.seedItemId);
        Weather.Effects memory e = weather.currentEffects();

        // Weather scales effective growth speed. Crop is ready once accumulated
        // effective growth time reaches the seed's base grow time.
        uint256 effectiveElapsed = ((block.timestamp - plot.plantedAt) * e.growthBps) / 10000;
        if (effectiveElapsed < info.growTime) revert NotMature();

        GameTypes.Survival memory s = _previewSurvival(tokenId);
        if (s.energy < HARVEST_ENERGY) revert LowEnergy();

        uint256 amount = (uint256(info.yieldAmount) * e.yieldBps) / 10000;
        delete _plots[tokenId][plotIndex];

        if (amount > 0) {
            items.gameMint(msg.sender, info.yieldItemId, amount);
        }
        s.energy -= HARVEST_ENERGY;
        character.setSurvival(tokenId, s);
        emit Harvested(msg.sender, plotIndex, info.yieldItemId, amount);
    }

    function plotOf(address player, uint256 plotIndex)
        external
        view
        returns (uint256 seedItemId, uint64 plantedAt, bool ready, uint256 secondsLeft)
    {
        uint256 tokenId = character.tokenOf(player);
        Plot memory plot = _plots[tokenId][plotIndex];
        seedItemId = plot.seedItemId;
        plantedAt = plot.plantedAt;
        if (plot.seedItemId == 0) {
            return (0, 0, false, 0);
        }
        GameTypes.ItemInfo memory info = items.itemInfo(plot.seedItemId);
        Weather.Effects memory e = weather.currentEffects();
        uint256 effectiveElapsed = ((block.timestamp - plot.plantedAt) * e.growthBps) / 10000;
        if (effectiveElapsed >= info.growTime) {
            ready = true;
            secondsLeft = 0;
        } else {
            ready = false;
            // Convert remaining effective time back to real seconds at current rate.
            uint256 remainingEffective = info.growTime - effectiveElapsed;
            secondsLeft = e.growthBps == 0 ? type(uint256).max : (remainingEffective * 10000) / e.growthBps;
        }
    }

    // ---------------------------------------------------------------------
    // Ranch
    // ---------------------------------------------------------------------

    function pastureCapacity(address player) public view returns (uint256) {
        return BASE_PASTURE + land.zoneUnits(player, GameTypes.LandZone.PASTURE);
    }

    function feed(uint256 animalItemId, uint256 feedItemId, uint256 amount) external nonReentrant {
        if (amount == 0) revert NotFeed();
        uint256 tokenId = _tokenOf(msg.sender);
        if (items.balanceOf(msg.sender, animalItemId) == 0) revert DoNotOwn();
        if (items.categoryOf(animalItemId) != GameTypes.ItemCategory.ANIMAL) revert NotAnimal();
        if (items.categoryOf(feedItemId) != GameTypes.ItemCategory.FEED) revert NotFeed();

        GameTypes.Survival memory s = _previewSurvival(tokenId);
        if (s.energy < FEED_ENERGY) revert LowEnergy();

        items.gameBurn(msg.sender, feedItemId, amount);
        _herds[tokenId][animalItemId].lastFed = uint64(block.timestamp);

        s.energy -= FEED_ENERGY;
        character.setSurvival(tokenId, s);
        emit Fed(msg.sender, animalItemId, feedItemId, amount);
    }

    function collect(uint256 animalItemId) external nonReentrant {
        uint256 tokenId = _tokenOf(msg.sender);
        uint256 count = items.balanceOf(msg.sender, animalItemId);
        if (count == 0) revert DoNotOwn();

        GameTypes.ItemInfo memory info = items.itemInfo(animalItemId);
        if (info.category != GameTypes.ItemCategory.ANIMAL) revert NotAnimal();

        Herd memory herd = _herds[tokenId][animalItemId];
        if (herd.lastFed == 0 || block.timestamp - herd.lastFed > FEED_WINDOW) revert NotFed();
        if (block.timestamp < uint256(herd.lastCollected) + info.cooldown) revert CollectCooldown();

        GameTypes.Survival memory s = _previewSurvival(tokenId);
        if (s.energy < COLLECT_ENERGY) revert LowEnergy();

        Weather.Effects memory e = weather.currentEffects();
        uint256 productiveHead = count;
        uint256 cap = pastureCapacity(msg.sender);
        if (productiveHead > cap) {
            productiveHead = cap; // overcrowding: only capacity-worth of animals produce
        }
        uint256 amount = (uint256(info.yieldAmount) * productiveHead * e.yieldBps) / 10000;

        _herds[tokenId][animalItemId].lastCollected = uint64(block.timestamp);
        if (amount > 0) {
            items.gameMint(msg.sender, info.yieldItemId, amount);
        }
        s.energy -= COLLECT_ENERGY;
        character.setSurvival(tokenId, s);
        emit Collected(msg.sender, animalItemId, info.yieldItemId, amount);
    }

    function herdOf(address player, uint256 animalItemId)
        external
        view
        returns (uint256 count, uint64 lastFed, uint64 lastCollected, bool fed, bool collectReady)
    {
        uint256 tokenId = character.tokenOf(player);
        count = items.balanceOf(player, animalItemId);
        Herd memory herd = _herds[tokenId][animalItemId];
        lastFed = herd.lastFed;
        lastCollected = herd.lastCollected;
        fed = herd.lastFed != 0 && block.timestamp - herd.lastFed <= FEED_WINDOW;
        uint256 cd = items.exists(animalItemId) ? items.itemInfo(animalItemId).cooldown : 0;
        collectReady = fed && block.timestamp >= uint256(herd.lastCollected) + cd;
    }

    // ---------------------------------------------------------------------
    // Forest
    // ---------------------------------------------------------------------

    function forageReadyAt(address player) external view returns (uint256) {
        uint256 tokenId = character.tokenOf(player);
        return uint256(lastForaged[tokenId]) + FORAGE_COOLDOWN;
    }

    function forage() external nonReentrant {
        uint256 tokenId = _tokenOf(msg.sender);
        Weather.Effects memory e = weather.currentEffects();
        if (!e.forageOpen) revert ForestClosed();
        if (block.timestamp < uint256(lastForaged[tokenId]) + FORAGE_COOLDOWN) revert ForageCooldown();

        GameTypes.Survival memory s = _previewSurvival(tokenId);
        if (s.energy < FORAGE_ENERGY) revert LowEnergy();

        uint256 forestBonus = land.zoneUnits(msg.sender, GameTypes.LandZone.FOREST);
        uint256 woodAmount = ((BASE_WOOD + forestBonus) * e.yieldBps) / 10000;
        uint256 berryAmount = (forageBerryAmount * e.yieldBps) / 10000;

        lastForaged[tokenId] = uint64(block.timestamp);

        if (woodItemId != 0 && woodAmount > 0) {
            items.gameMint(msg.sender, woodItemId, woodAmount);
        }
        if (berryItemId != 0 && berryAmount > 0) {
            items.gameMint(msg.sender, berryItemId, berryAmount);
        }
        s.energy -= FORAGE_ENERGY;
        character.setSurvival(tokenId, s);
        emit Foraged(msg.sender, woodAmount, berryAmount);
    }

    // ---------------------------------------------------------------------
    // Survival
    // ---------------------------------------------------------------------

    /// @notice Eat produce to restore satiety.
    function eat(uint256 produceItemId, uint256 amount) external nonReentrant {
        if (amount == 0) revert NotProduce();
        uint256 tokenId = _tokenOf(msg.sender);
        GameTypes.ItemInfo memory info = items.itemInfo(produceItemId);
        if (info.category != GameTypes.ItemCategory.PRODUCE || info.nutrition == 0) revert NotProduce();

        items.gameBurn(msg.sender, produceItemId, amount);

        GameTypes.Survival memory s = _previewSurvival(tokenId);
        uint256 restored = uint256(s.satiety) + uint256(info.nutrition) * amount;
        s.satiety = restored > 100 ? 100 : uint16(restored);
        character.setSurvival(tokenId, s);
        emit Ate(msg.sender, produceItemId, amount, s.satiety);
    }

    /// @notice Rest at home to fully restore energy.
    function rest() external nonReentrant {
        uint256 tokenId = _tokenOf(msg.sender);
        GameTypes.Survival memory s = _previewSurvival(tokenId);
        s.energy = 100;
        character.setSurvival(tokenId, s);
        emit Rested(msg.sender, s.energy);
    }

    /// @notice Persist decayed survival stats on-chain (optional; reads auto-decay).
    function sync() external nonReentrant {
        uint256 tokenId = _tokenOf(msg.sender);
        GameTypes.Survival memory s = _previewSurvival(tokenId);
        character.setSurvival(tokenId, s);
    }

    /// @notice Current (time/weather-decayed) survival stats without writing state.
    function survivalPreview(address player) external view returns (GameTypes.Survival memory) {
        return _previewSurvival(character.tokenOf(player));
    }

    // ---------------------------------------------------------------------
    // Internal survival maths
    // ---------------------------------------------------------------------

    function _previewSurvival(uint256 tokenId) internal view returns (GameTypes.Survival memory s) {
        s = character.survivalOf(tokenId);
        uint256 elapsed = block.timestamp - s.lastUpdate;
        if (elapsed == 0) {
            return s;
        }

        GameTypes.Weather w = weather.currentWeather();
        Weather.Effects memory e = weather.effectsOf(w);

        // Cold weather drains energy faster; worn clothing (warmth) mitigates it.
        uint256 energyDrainBps = e.energyDrainBps;
        if (w == GameTypes.Weather.WINTER || w == GameTypes.Weather.STORM) {
            uint256 relief = character.totalWarmth(tokenId) * 300;
            energyDrainBps = energyDrainBps > relief ? energyDrainBps - relief : 5000;
        }

        uint256 satLoss = (elapsed * SATIETY_DECAY_PER_HOUR * e.satietyDrainBps) / (3600 * 10000);
        uint256 energyLoss = (elapsed * ENERGY_DECAY_PER_HOUR * energyDrainBps) / (3600 * 10000);

        uint256 newSatiety = s.satiety > satLoss ? s.satiety - satLoss : 0;
        uint256 newEnergy = s.energy > energyLoss ? s.energy - energyLoss : 0;
        uint256 newHealth = s.health;

        if (newSatiety == 0) {
            uint256 healthLoss = (elapsed * HEALTH_DECAY_PER_HOUR) / 3600;
            newHealth = newHealth > healthLoss ? newHealth - healthLoss : 0;
        } else if (newSatiety >= 60 && newEnergy >= 40) {
            uint256 healthGain = (elapsed * HEALTH_REGEN_PER_HOUR) / 3600;
            newHealth = newHealth + healthGain;
            if (newHealth > 100) newHealth = 100;
        }

        s.satiety = uint16(newSatiety);
        s.energy = uint16(newEnergy);
        s.health = uint16(newHealth);
        s.lastUpdate = uint64(block.timestamp);
    }

    function _tokenOf(address player) internal view returns (uint256 tokenId) {
        tokenId = character.tokenOf(player);
        if (tokenId == 0) revert NoCharacter();
    }
}
