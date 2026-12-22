package com.example.data

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.random.Random

/**
 * Local on-device profile storage for players playing without Google Sign-In.
 * Keeps progression, unlocked skins/characters, stats, and settings intact across restarts
 * without calling Firebase Auth or Firestore.
 */
class LocalGuestStore(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private val _profile = MutableStateFlow(loadProfile())
    val profile: StateFlow<UserProfile> = _profile.asStateFlow()

    private val _lastDailyClaimDay = MutableStateFlow(prefs.getString(KEY_DAILY_CLAIM_DAY, "") ?: "")
    val lastDailyClaimDay: StateFlow<String> = _lastDailyClaimDay.asStateFlow()

    private fun loadProfile(): UserProfile {
        val defaultCallsign = prefs.getString(KEY_CALLSIGN, null) ?: run {
            val code = "CV${Random.nextInt(100, 999)}"
            prefs.edit().putString(KEY_CALLSIGN, code).apply()
            code
        }
        val validChars = listOf("chimpanski", "kaelen", "bonebruiser", "defiers_anthem")
        val savedChar = prefs.getString(KEY_SEL_CHAR, "chimpanski") ?: "chimpanski"
        val normalizedChar = if (savedChar in validChars) savedChar else "chimpanski"
        val skins = prefs.getStringSet(KEY_OWNED_SKINS, null)?.toList()?.ifEmpty { listOf("skin_default") }
            ?: listOf("skin_default")

        return UserProfile(
            userId = "guest_local",
            displayName = prefs.getString(KEY_NAME, "Convidado") ?: "Convidado",
            callsign = defaultCallsign,
            level = prefs.getLong(KEY_LEVEL, 1L),
            xp = prefs.getLong(KEY_XP, 120L),
            coins = prefs.getLong(KEY_COINS, 2500L),
            gems = prefs.getLong(KEY_GEMS, 150L),
            wins = prefs.getLong(KEY_WINS, 0L),
            matchesPlayed = prefs.getLong(KEY_MATCHES, 0L),
            eliminations = prefs.getLong(KEY_ELIMS, 0L),
            selectedCharacterId = normalizedChar,
            selectedWeaponId = prefs.getString(KEY_SEL_WEAPON, "ar_valkyrie") ?: "ar_valkyrie",
            selectedWeaponSkinId = prefs.getString(KEY_SEL_SKIN, "skin_default") ?: "skin_default",
            ownedCharacterIds = validChars,
            ownedSkinIds = skins,
            graphicsQuality = prefs.getString(KEY_GRAPHICS, "HIGH") ?: "HIGH",
            masterVolume = prefs.getFloat(KEY_VOLUME, 0.85f).toDouble(),
            sensitivity = prefs.getFloat(KEY_SENS, 1.0f).toDouble(),
            autoAimEnabled = prefs.getBoolean(KEY_AUTO_AIM, true)
        )
    }

    private fun save(next: UserProfile) {
        prefs.edit()
            .putString(KEY_NAME, next.displayName)
            .putString(KEY_CALLSIGN, next.callsign)
            .putLong(KEY_LEVEL, next.level)
            .putLong(KEY_XP, next.xp)
            .putLong(KEY_COINS, next.coins)
            .putLong(KEY_GEMS, next.gems)
            .putLong(KEY_WINS, next.wins)
            .putLong(KEY_MATCHES, next.matchesPlayed)
            .putLong(KEY_ELIMS, next.eliminations)
            .putString(KEY_SEL_CHAR, next.selectedCharacterId)
            .putString(KEY_SEL_WEAPON, next.selectedWeaponId)
            .putString(KEY_SEL_SKIN, next.selectedWeaponSkinId)
            .putStringSet(KEY_OWNED_CHARS, next.ownedCharacterIds.toSet())
            .putStringSet(KEY_OWNED_SKINS, next.ownedSkinIds.toSet())
            .putString(KEY_GRAPHICS, next.graphicsQuality)
            .putFloat(KEY_VOLUME, next.masterVolume.toFloat())
            .putFloat(KEY_SENS, next.sensitivity.toFloat())
            .putBoolean(KEY_AUTO_AIM, next.autoAimEnabled)
            .apply()
        _profile.value = next
    }

    fun updateDisplayName(name: String) {
        save(_profile.value.copy(displayName = name.trim().take(24)))
    }

    fun equipCharacter(charId: String) {
        val validChars = listOf("chimpanski", "kaelen", "bonebruiser", "defiers_anthem")
        val valid = if (charId in validChars) charId else "chimpanski"
        save(_profile.value.copy(selectedCharacterId = valid, ownedCharacterIds = validChars))
    }

    fun equipWeapon(weaponId: String) {
        save(_profile.value.copy(selectedWeaponId = weaponId))
    }

    fun equipSkin(skinId: String) {
        val cur = _profile.value
        if (skinId in cur.ownedSkinIds) {
            save(cur.copy(selectedWeaponSkinId = skinId))
        }
    }

    fun purchaseShopItem(item: ShopItemDef): Pair<Boolean, String> {
        val cur = _profile.value
        if (item.kind == "CHARACTER" && item.targetId in cur.ownedCharacterIds) {
            equipCharacter(item.targetId)
            return true to "${item.name} equipado!"
        }
        if (item.kind == "SKIN" && item.targetId in cur.ownedSkinIds) {
            equipSkin(item.targetId)
            return true to "${item.name} equipado!"
        }
        if (cur.coins < item.priceCoins) {
            return false to "Ouro insuficiente (${item.priceCoins} necessário)"
        }
        val coinsLeft = (cur.coins - item.priceCoins).coerceAtLeast(0L)
        val updated = if (item.kind == "CHARACTER") {
            cur.copy(
                coins = coinsLeft,
                ownedCharacterIds = (cur.ownedCharacterIds + item.targetId).distinct(),
                selectedCharacterId = item.targetId
            )
        } else {
            cur.copy(
                coins = coinsLeft,
                ownedSkinIds = (cur.ownedSkinIds + item.targetId).distinct(),
                selectedWeaponSkinId = item.targetId
            )
        }
        save(updated)
        return true to "${item.name} desbloqueado e equipado!"
    }

    fun updateSettings(graphics: String, volume: Float, sensitivity: Float, autoAim: Boolean) {
        save(
            _profile.value.copy(
                graphicsQuality = graphics,
                masterVolume = volume.toDouble().coerceIn(0.0, 1.0),
                sensitivity = sensitivity.toDouble().coerceIn(0.2, 2.5),
                autoAimEnabled = autoAim
            )
        )
    }

    fun recordMatchResult(won: Boolean, kills: Int) {
        val cur = _profile.value
        val earnedCoins = if (won) 220L else 80L
        val earnedXp = (if (won) 260L else 120L) + kills * 35L
        val totalXp = cur.xp + earnedXp
        val levelGain = totalXp / 1000L
        val newXp = totalXp % 1000L
        save(
            cur.copy(
                matchesPlayed = cur.matchesPlayed + 1L,
                wins = cur.wins + if (won) 1L else 0L,
                eliminations = cur.eliminations + kills.coerceAtLeast(0),
                coins = cur.coins + earnedCoins,
                level = cur.level + levelGain,
                xp = newXp
            )
        )
    }

    fun canClaimDailyToday(accountKey: String = "guest"): Boolean {
        val key = "${KEY_DAILY_CLAIM_DAY}_$accountKey"
        val saved = prefs.getString(key, "") ?: ""
        return saved != todayUtcKey()
    }

    fun markDailyClaimedToday(accountKey: String = "guest") {
        val today = todayUtcKey()
        prefs.edit().putString("${KEY_DAILY_CLAIM_DAY}_$accountKey", today).apply()
        if (accountKey == "guest") _lastDailyClaimDay.value = today
    }

    fun claimGuestDailyReward(): Boolean {
        if (!canClaimDailyToday("guest")) return false
        val cur = _profile.value
        val totalXp = cur.xp + 250L
        save(
            cur.copy(
                coins = cur.coins + 300L,
                level = cur.level + (totalXp / 1000L),
                xp = totalXp % 1000L
            )
        )
        markDailyClaimedToday("guest")
        return true
    }

    companion object {
        private const val PREFS_NAME = "lbr_local_guest_prefs"
        private const val KEY_NAME = "display_name"
        private const val KEY_CALLSIGN = "callsign"
        private const val KEY_LEVEL = "level"
        private const val KEY_XP = "xp"
        private const val KEY_COINS = "coins"
        private const val KEY_GEMS = "gems"
        private const val KEY_WINS = "wins"
        private const val KEY_MATCHES = "matches"
        private const val KEY_ELIMS = "elims"
        private const val KEY_SEL_CHAR = "sel_char"
        private const val KEY_SEL_WEAPON = "sel_weapon"
        private const val KEY_SEL_SKIN = "sel_skin"
        private const val KEY_OWNED_CHARS = "owned_chars"
        private const val KEY_OWNED_SKINS = "owned_skins"
        private const val KEY_GRAPHICS = "graphics"
        private const val KEY_VOLUME = "volume"
        private const val KEY_SENS = "sens"
        private const val KEY_AUTO_AIM = "auto_aim"
        private const val KEY_DAILY_CLAIM_DAY = "daily_claim_day"

        fun todayUtcKey(): String {
            val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
            sdf.timeZone = TimeZone.getTimeZone("UTC")
            return sdf.format(Date())
        }
    }
}
