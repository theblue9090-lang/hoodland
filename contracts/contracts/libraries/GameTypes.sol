// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title GameTypes
/// @notice Shared enums and structs used across the Hoodland contracts.
library GameTypes {
    /// @notice High-level classification of every inventory item.
    enum ItemCategory {
        NONE, // 0 - unregistered
        SEED, // 1 - plantable in the garden
        FEED, // 2 - fed to livestock in the ranch
        PRODUCE, // 3 - harvested crops / animal products (edible, sellable)
        TOOL, // 4 - gardening/forestry tools
        CLOTHING, // 5 - wearable, improves survival
        ANIMAL // 6 - livestock kept in the ranch
    }

    /// @notice The four weather states of Hoodland.
    /// Musim Panas / Musim Dingin / Musim Panen / Badai
    enum Weather {
        SUMMER, // 0 - Musim Panas: fast growth, high energy burn
        WINTER, // 1 - Musim Dingin: slow growth, cold drains energy
        HARVEST, // 2 - Musim Panen: bonus yields
        STORM // 3 - Badai: dangerous, foraging closed, crops at risk
    }

    /// @notice Wearable equipment slots on a character.
    enum ClothingSlot {
        NONE, // 0 - not clothing
        HEAD, // 1
        BODY, // 2
        LEGS, // 3
        FEET, // 4
        ACCESSORY // 5
    }

    /// @notice Land parcels are zoned; each zone unlocks a different activity capacity.
    enum LandZone {
        GARDEN, // 0 - adds crop plots
        PASTURE, // 1 - adds livestock capacity
        FOREST // 2 - boosts foraging yields
    }

    /// @notice Static, admin-configured definition of an inventory item.
    struct ItemInfo {
        ItemCategory category;
        ClothingSlot slot; // only meaningful for CLOTHING
        uint32 growTime; // SEED: base seconds to mature
        uint32 yieldItemId; // SEED/ANIMAL: item produced on harvest/collect
        uint32 yieldAmount; // SEED/ANIMAL: base units produced
        uint32 nutrition; // PRODUCE: satiety restored per unit / FEED: feed value
        uint32 cooldown; // ANIMAL: seconds between product collections
        uint16 warmth; // CLOTHING: cold protection (energy save in winter/storm)
        string name;
        bool exists;
    }

    /// @notice A character's freely-editable cosmetic appearance.
    /// Base appearance is free to change; wearing CLOTHING requires owning the item.
    struct Appearance {
        uint8 body;
        uint8 skin;
        uint8 hair;
        uint8 hairColor;
        uint8 eyes;
        uint8 face;
    }

    /// @notice Mutable survival stats. All values are 0..100 where higher is better.
    struct Survival {
        uint16 health; // reaches 0 -> character faints and must recover
        uint16 satiety; // fullness; decays over time, restored by eating
        uint16 energy; // stamina for actions; restored by resting
        uint64 lastUpdate; // timestamp of the last stat synchronization
        bool exists;
    }
}
