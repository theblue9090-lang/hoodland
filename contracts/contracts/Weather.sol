// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {GameTypes} from "./libraries/GameTypes.sol";

/// @title Weather
/// @notice Fully on-chain, deterministic weather clock for Hoodland.
/// @dev The current weather is derived from `block.timestamp` so it is trustless
///      and identical for every player. The owner may temporarily force a weather
///      event (e.g. a surprise storm) which overrides the schedule until it expires.
contract Weather is Ownable {
    using GameTypes for GameTypes.Weather;

    /// @notice Bundled multipliers applied by the game engine, in basis points (10000 = 100%).
    struct Effects {
        uint16 growthBps; // crop growth speed
        uint16 yieldBps; // harvest / animal product yield
        uint16 energyDrainBps; // how fast energy decays
        uint16 satietyDrainBps; // how fast satiety decays
        bool forageOpen; // whether the forest can be foraged
    }

    /// @notice Seconds each weather phase lasts before the schedule advances.
    uint256 public seasonDuration;

    /// @notice Timestamp the weather clock is anchored to (set at deployment).
    uint256 public immutable epoch;

    /// @notice Ordered rotation of weather phases.
    GameTypes.Weather[] private _cycle;

    /// @notice Active forced-weather override (if `forcedUntil > block.timestamp`).
    GameTypes.Weather public forcedWeather;
    uint256 public forcedUntil;

    event SeasonDurationUpdated(uint256 duration);
    event CycleUpdated(uint8[] cycle);
    event WeatherForced(GameTypes.Weather weather, uint256 until);
    event ForcedWeatherCleared();

    error InvalidDuration();
    error EmptyCycle();

    constructor(uint256 seasonDuration_, address owner_) Ownable(owner_) {
        if (seasonDuration_ == 0) revert InvalidDuration();
        seasonDuration = seasonDuration_;
        epoch = block.timestamp;
        // Default rotation: Summer -> Harvest -> Winter -> Storm.
        _cycle.push(GameTypes.Weather.SUMMER);
        _cycle.push(GameTypes.Weather.HARVEST);
        _cycle.push(GameTypes.Weather.WINTER);
        _cycle.push(GameTypes.Weather.STORM);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    /// @notice The weather affecting gameplay right now.
    function currentWeather() public view returns (GameTypes.Weather) {
        if (forcedUntil > block.timestamp) {
            return forcedWeather;
        }
        uint256 idx = ((block.timestamp - epoch) / seasonDuration) % _cycle.length;
        return _cycle[idx];
    }

    /// @notice Seconds remaining until the weather is scheduled to change.
    function secondsUntilChange() external view returns (uint256) {
        if (forcedUntil > block.timestamp) {
            return forcedUntil - block.timestamp;
        }
        uint256 elapsed = (block.timestamp - epoch) % seasonDuration;
        return seasonDuration - elapsed;
    }

    /// @notice The full rotation of scheduled weather phases.
    function cycle() external view returns (GameTypes.Weather[] memory) {
        return _cycle;
    }

    /// @notice Gameplay multipliers for the current weather.
    function currentEffects() external view returns (Effects memory) {
        return effectsOf(currentWeather());
    }

    /// @notice Gameplay multipliers for a specific weather value.
    function effectsOf(GameTypes.Weather weather) public pure returns (Effects memory) {
        if (weather == GameTypes.Weather.SUMMER) {
            return Effects(13000, 11000, 12000, 12000, true);
        } else if (weather == GameTypes.Weather.WINTER) {
            return Effects(6000, 8000, 15000, 10000, true);
        } else if (weather == GameTypes.Weather.HARVEST) {
            return Effects(12000, 15000, 10000, 10000, true);
        } else {
            // STORM
            return Effects(4000, 5000, 20000, 13000, false);
        }
    }

    // ---------------------------------------------------------------------
    // Admin
    // ---------------------------------------------------------------------

    function setSeasonDuration(uint256 duration) external onlyOwner {
        if (duration == 0) revert InvalidDuration();
        seasonDuration = duration;
        emit SeasonDurationUpdated(duration);
    }

    /// @notice Replace the scheduled weather rotation.
    function setCycle(uint8[] calldata newCycle) external onlyOwner {
        if (newCycle.length == 0) revert EmptyCycle();
        delete _cycle;
        for (uint256 i = 0; i < newCycle.length; i++) {
            _cycle.push(GameTypes.Weather(newCycle[i]));
        }
        emit CycleUpdated(newCycle);
    }

    /// @notice Force a weather event for `duration` seconds, overriding the schedule.
    function forceWeather(GameTypes.Weather weather, uint256 duration) external onlyOwner {
        if (duration == 0) revert InvalidDuration();
        forcedWeather = weather;
        forcedUntil = block.timestamp + duration;
        emit WeatherForced(weather, forcedUntil);
    }

    /// @notice Cancel any active forced weather, returning to the schedule.
    function clearForcedWeather() external onlyOwner {
        forcedUntil = 0;
        emit ForcedWeatherCleared();
    }
}
