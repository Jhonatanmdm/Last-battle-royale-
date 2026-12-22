package com.example.data

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.ServerTimestamp

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "Operador",
    val callsign: String = "LBR001",
    val level: Long = 1L,
    val xp: Long = 0L,
    val coins: Long = 2500L,
    val gems: Long = 150L,
    val wins: Long = 0L,
    val matchesPlayed: Long = 0L,
    val eliminations: Long = 0L,
    val selectedCharacterId: String = "chimpanski",
    val selectedWeaponId: String = "ar_valkyrie",
    val selectedWeaponSkinId: String = "skin_default",
    val ownedCharacterIds: List<String> = listOf("chimpanski", "kaelen", "bonebruiser", "defiers_anthem"),
    val ownedSkinIds: List<String> = listOf("skin_default"),
    val graphicsQuality: String = "HIGH",
    val masterVolume: Double = 0.85,
    val sensitivity: Double = 1.0,
    val autoAimEnabled: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class PublicPlayer(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "",
    val callsign: String = "",
    val level: Long = 1L,
    val characterId: String = "chimpanski",
    val weaponSkinId: String = "skin_default",
    val presence: String = "LOBBY",
    val discoverable: Boolean = true,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class FriendEntry(
    @DocumentId val id: String = "",
    val friendUid: String = "",
    val displayName: String = "",
    val callsign: String = "",
    val characterId: String = "chimpanski",
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class MatchRoom(
    @DocumentId val id: String = "",
    val hostId: String = "",
    val roomCode: String = "",
    val mode: String = "SQUAD",
    val mapName: String = "Ilha Solaris",
    val status: String = "WAITING",
    val visibility: String = "PUBLIC",
    val maxPlayers: Long = 8L,
    val playerIds: List<String> = emptyList(),
    val planeAngleDeg: Double = 45.0,
    val zoneCenterX: Double = 0.0,
    val zoneCenterZ: Double = 0.0,
    val zoneRadius: Double = 160.0,
    val countdownEndsMs: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class RoomPlayer(
    @DocumentId val id: String = "",
    val roomId: String = "",
    val playerId: String = "",
    val displayName: String = "",
    val characterId: String = "chimpanski",
    val weaponId: String = "ar_valkyrie",
    val weaponSkinId: String = "skin_default",
    val teamSlot: Long = 1L,
    val ready: Boolean = false,
    val visibility: String = "PUBLIC",
    val phase: String = "LOBBY",
    val posX: Double = 0.0,
    val posY: Double = 1.0,
    val posZ: Double = 0.0,
    val yaw: Double = 0.0,
    val hp: Long = 100L,
    val ammo: Long = 30L,
    val kills: Long = 0L,
    val fireSeq: Long = 0L,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class CombatEvent(
    @DocumentId val id: String = "",
    val roomId: String = "",
    val senderId: String = "",
    val targetId: String? = null,
    val eventType: String = "PING",
    val damage: Long = 0L,
    val visibility: String = "PUBLIC",
    val message: String = "",
    @ServerTimestamp val createdAt: Timestamp? = null
)

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}
