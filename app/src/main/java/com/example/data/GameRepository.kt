package com.example.data

import android.content.Context
import com.example.R
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.Firebase
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import kotlin.math.abs
import kotlin.random.Random

class GameRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String =
        auth.currentUser?.uid
            ?: throw IllegalStateException("Faça login com Google para acessar o multiplayer online.")

    private fun sanitizeDisplayName(raw: String?): String {
        val cleaned = raw?.trim()?.take(24).orEmpty()
        return if (cleaned.isNotEmpty()) cleaned else "Operador"
    }

    private fun buildCallsign(uid: String): String {
        val suffix = abs(uid.hashCode()).toString(36).uppercase().take(4).padStart(4, '0')
        return "LBR$suffix"
    }

    private fun buildRoomCode(): String {
        val chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        return (1..6).map { chars[Random.nextInt(chars.length)] }.joinToString("")
    }

    private fun isValidDocId(id: String): Boolean =
        id.matches(Regex("^[a-zA-Z0-9_\\-]{1,128}$"))

    fun observeProfile(userId: String): Flow<UserProfile?> = flow {
        val path = "users/$userId"
        emitAll(
            db.collection("users").document(userId)
                .snapshots()
                .map { snap ->
                    snap.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamError(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observeFriends(userId: String): Flow<List<FriendEntry>> = flow {
        val path = "users/$userId/friends"
        emitAll(
            db.collection("users").document(userId).collection("friends")
                .snapshots()
                .map { snap ->
                    snap.toObjects(FriendEntry::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamError(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observePublicPlayers(userId: String): Flow<List<PublicPlayer>> = flow {
        val path = "public_players"
        emitAll(
            db.collection("public_players")
                .whereEqualTo("discoverable", true)
                .limit(30)
                .snapshots()
                .map { snap ->
                    snap.toObjects(PublicPlayer::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .filter { it.userId != userId }
                }
                .catch { error ->
                    logStreamError(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observePublicRooms(userId: String): Flow<List<MatchRoom>> = flow {
        val path = "rooms"
        emitAll(
            db.collection("rooms")
                .whereEqualTo("visibility", "PUBLIC")
                .limit(25)
                .snapshots()
                .map { snap ->
                    snap.toObjects(MatchRoom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .filter { it.status != "FINISHED" }
                        .sortedByDescending { it.updatedAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamError(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeRoom(roomId: String, userId: String): Flow<MatchRoom?> = flow {
        val path = "rooms/$roomId"
        emitAll(
            db.collection("rooms").document(roomId)
                .snapshots()
                .map { snap ->
                    snap.toObject(MatchRoom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamError(error, OperationType.GET, path, userId)
                    throw error
                }
        )
    }

    fun observeRoomPlayers(roomId: String, userId: String): Flow<List<RoomPlayer>> = flow {
        val path = "rooms/$roomId/players"
        emitAll(
            db.collection("rooms").document(roomId).collection("players")
                .whereEqualTo("roomId", roomId)
                .whereEqualTo("visibility", "PUBLIC")
                .snapshots()
                .map { snap ->
                    snap.toObjects(RoomPlayer::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    logStreamError(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    fun observeRoomEvents(roomId: String, userId: String): Flow<List<CombatEvent>> = flow {
        val path = "rooms/$roomId/events"
        emitAll(
            db.collection("rooms").document(roomId).collection("events")
                .whereEqualTo("roomId", roomId)
                .whereEqualTo("visibility", "PUBLIC")
                .limit(30)
                .snapshots()
                .map { snap ->
                    snap.toObjects(CombatEvent::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt?.seconds ?: 0L }
                }
                .catch { error ->
                    logStreamError(error, OperationType.LIST, path, userId)
                    throw error
                }
        )
    }

    private fun logStreamError(
        error: Throwable,
        op: OperationType,
        path: String,
        expectedUid: String
    ) {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) return
        if (auth.currentUser?.uid == expectedUid) {
            handleFirestoreError(firestoreError ?: error, op, path)
        }
    }

    suspend fun ensureUserProfile(): Result<UserProfile> {
        var docPath = "users/unauthenticated"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid"
            val docRef = db.collection("users").document(uid)
            val snap = docRef.get().await()
            val existing = snap.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
            if (existing != null) {
                syncPublicPlayer(existing, "LOBBY")
                Result.success(existing)
            } else {
                val displayName = sanitizeDisplayName(auth.currentUser?.displayName)
                val callsign = buildCallsign(uid)
                val payload = mapOf(
                    "userId" to uid,
                    "displayName" to displayName,
                    "callsign" to callsign,
                    "level" to 1L,
                    "xp" to 0L,
                    "coins" to 2500L,
                    "gems" to 150L,
                    "wins" to 0L,
                    "matchesPlayed" to 0L,
                    "eliminations" to 0L,
                    "selectedCharacterId" to "chimpanski",
                    "selectedWeaponId" to "ar_valkyrie",
                    "selectedWeaponSkinId" to "skin_default",
                    "ownedCharacterIds" to listOf("chimpanski", "kaelen", "bonebruiser", "defiers_anthem"),
                    "ownedSkinIds" to listOf("skin_default"),
                    "graphicsQuality" to "HIGH",
                    "masterVolume" to 0.85,
                    "sensitivity" to 1.0,
                    "autoAimEnabled" to true,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                docRef.set(payload).await()
                val created = UserProfile(
                    id = uid,
                    userId = uid,
                    displayName = displayName,
                    callsign = callsign
                )
                syncPublicPlayer(created, "LOBBY")
                Result.success(created)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun syncPublicPlayer(profile: UserProfile, presence: String): Result<Unit> {
        var docPath = "public_players/unauthenticated"
        return try {
            val uid = requireUserId()
            docPath = "public_players/$uid"
            val docRef = db.collection("public_players").document(uid)
            val snap = docRef.get().await()
            val safePresence = if (presence in listOf("LOBBY", "QUEUE", "IN_MATCH", "OFFLINE")) presence else "LOBBY"
            if (snap.exists()) {
                docRef.update(
                    mapOf(
                        "displayName" to profile.displayName.take(32).ifBlank { "Operador" },
                        "callsign" to profile.callsign.take(16).ifBlank { buildCallsign(uid) },
                        "level" to profile.level.coerceIn(1L, 999L),
                        "characterId" to profile.selectedCharacterId.take(40),
                        "weaponSkinId" to profile.selectedWeaponSkinId.take(40),
                        "presence" to safePresence,
                        "discoverable" to true,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                docRef.set(
                    mapOf(
                        "userId" to uid,
                        "displayName" to profile.displayName.take(32).ifBlank { "Operador" },
                        "callsign" to profile.callsign.take(16).ifBlank { buildCallsign(uid) },
                        "level" to profile.level.coerceIn(1L, 999L),
                        "characterId" to profile.selectedCharacterId.take(40),
                        "weaponSkinId" to profile.selectedWeaponSkinId.take(40),
                        "presence" to safePresence,
                        "discoverable" to true,
                        "createdAt" to FieldValue.serverTimestamp(),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun updateProfileFields(fields: Map<String, Any>): Result<Unit> {
        var docPath = "users/unauthenticated"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid"
            val payload = fields.toMutableMap()
            payload["updatedAt"] = FieldValue.serverTimestamp()
            db.collection("users").document(uid).update(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun addFriend(player: PublicPlayer): Result<Unit> {
        var docPath = "users/unauthenticated/friends"
        return try {
            val uid = requireUserId()
            require(isValidDocId(player.userId)) { "ID de jogador inválido" }
            require(player.userId != uid) { "Você não pode adicionar a si mesmo" }
            docPath = "users/$uid/friends/${player.userId}"
            val ref = db.collection("users").document(uid).collection("friends").document(player.userId)
            ref.set(
                mapOf(
                    "friendUid" to player.userId,
                    "displayName" to player.displayName.take(32).ifBlank { "Operador" },
                    "callsign" to player.callsign.take(16).ifBlank { "LBR000" },
                    "characterId" to player.characterId.take(40).ifBlank { "chimpanski" },
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun removeFriend(friendUid: String): Result<Unit> {
        var docPath = "users/unauthenticated/friends/$friendUid"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid/friends/$friendUid"
            db.collection("users").document(uid).collection("friends").document(friendUid).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docPath)
            Result.failure(e)
        }
    }

    suspend fun createOrJoinRoom(
        mode: GameModeOption,
        profile: UserProfile,
        targetRoomId: String? = null
    ): Result<String> {
        var docPath = "rooms"
        return try {
            val uid = requireUserId()
            val roomId: String
            val teamSlot: Long

            if (targetRoomId != null && isValidDocId(targetRoomId)) {
                docPath = "rooms/$targetRoomId"
                val ref = db.collection("rooms").document(targetRoomId)
                val snap = ref.get().await()
                val room = snap.toObject(MatchRoom::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                    ?: error("Sala não encontrada")
                if (uid !in room.playerIds) {
                    require(room.playerIds.size < room.maxPlayers.toInt()) { "Sala lotada" }
                    val updatedIds = room.playerIds + uid
                    ref.update(
                        mapOf(
                            "playerIds" to updatedIds,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                    teamSlot = ((updatedIds.size - 1) % mode.teamSize.coerceAtLeast(1) + 1).toLong().coerceIn(1L, 4L)
                } else {
                    teamSlot = ((room.playerIds.indexOf(uid).coerceAtLeast(0)) % mode.teamSize.coerceAtLeast(1) + 1).toLong().coerceIn(1L, 4L)
                }
                roomId = targetRoomId
            } else {
                val roomRef = db.collection("rooms").document()
                roomId = roomRef.id
                docPath = roomRef.path
                val payload = mapOf(
                    "hostId" to uid,
                    "roomCode" to buildRoomCode(),
                    "mode" to mode.id,
                    "mapName" to mode.mapName,
                    "status" to "WAITING",
                    "visibility" to "PUBLIC",
                    "maxPlayers" to mode.maxPlayers.toLong().coerceIn(2L, 12L),
                    "playerIds" to listOf(uid),
                    "planeAngleDeg" to Random.nextDouble(0.0, 360.0),
                    "zoneCenterX" to Random.nextDouble(-25.0, 25.0),
                    "zoneCenterZ" to Random.nextDouble(-25.0, 25.0),
                    "zoneRadius" to 160.0,
                    "countdownEndsMs" to 0L,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                roomRef.set(payload).await()
                teamSlot = 1L
            }

            // Upsert current user into rooms/{roomId}/players/{uid}
            val playerRef = db.collection("rooms").document(roomId).collection("players").document(uid)
            docPath = playerRef.path
            val weapon = GameCatalog.weaponById(profile.selectedWeaponId)
            val playerPayload = mapOf(
                "roomId" to roomId,
                "playerId" to uid,
                "displayName" to profile.displayName.take(32).ifBlank { "Operador" },
                "characterId" to profile.selectedCharacterId.take(40),
                "weaponId" to profile.selectedWeaponId.take(40),
                "weaponSkinId" to profile.selectedWeaponSkinId.take(40),
                "teamSlot" to teamSlot,
                "ready" to false,
                "visibility" to "PUBLIC",
                "phase" to "LOBBY",
                "posX" to 0.0,
                "posY" to 1.0,
                "posZ" to 0.0,
                "yaw" to 0.0,
                "hp" to 100L,
                "ammo" to weapon.magSize.toLong(),
                "kills" to 0L,
                "fireSeq" to 0L,
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            playerRef.set(playerPayload).await()
            syncPublicPlayer(profile, "QUEUE")
            Result.success(roomId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun toggleReady(roomId: String, ready: Boolean): Result<Unit> {
        var docPath = "rooms/$roomId/players"
        return try {
            val uid = requireUserId()
            docPath = "rooms/$roomId/players/$uid"
            db.collection("rooms").document(roomId).collection("players").document(uid)
                .update(
                    mapOf(
                        "ready" to ready,
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun updateRoomStatus(
        roomId: String,
        status: String,
        countdownEndsMs: Long = 0L,
        zoneRadius: Double? = null
    ): Result<Unit> {
        val docPath = "rooms/$roomId"
        return try {
            requireUserId()
            val payload = mutableMapOf<String, Any>(
                "status" to status,
                "countdownEndsMs" to countdownEndsMs,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (zoneRadius != null) {
                payload["zoneRadius"] = zoneRadius.coerceIn(5.0, 400.0)
            }
            db.collection("rooms").document(roomId).update(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun updatePlayerTransform(
        roomId: String,
        phase: String,
        posX: Double,
        posY: Double,
        posZ: Double,
        yaw: Double,
        hp: Int,
        ammo: Int,
        kills: Int,
        fireSeq: Int
    ): Result<Unit> {
        var docPath = "rooms/$roomId/players"
        return try {
            val uid = requireUserId()
            docPath = "rooms/$roomId/players/$uid"
            val safePhase = if (phase in listOf("LOBBY", "PLANE", "DROPPING", "GROUND", "ELIMINATED")) phase else "GROUND"
            db.collection("rooms").document(roomId).collection("players").document(uid)
                .update(
                    mapOf(
                        "phase" to safePhase,
                        "posX" to posX.coerceIn(-550.0, 550.0),
                        "posY" to posY.coerceIn(-40.0, 280.0),
                        "posZ" to posZ.coerceIn(-550.0, 550.0),
                        "yaw" to yaw.coerceIn(-99.0, 99.0),
                        "hp" to hp.toLong().coerceIn(0L, 100L),
                        "ammo" to ammo.toLong().coerceIn(0L, 200L),
                        "kills" to kills.toLong().coerceIn(0L, 100L),
                        "fireSeq" to fireSeq.toLong().coerceAtLeast(0L),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun sendCombatHit(
        roomId: String,
        targetUid: String,
        damage: Int,
        newHp: Int,
        eventType: String,
        message: String
    ): Result<Unit> {
        var docPath = "rooms/$roomId/players/$targetUid"
        return try {
            val uid = requireUserId()
            val safeHp = newHp.toLong().coerceIn(0L, 100L)
            val targetUpdates = mutableMapOf<String, Any>(
                "hp" to safeHp,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (safeHp == 0L) {
                targetUpdates["phase"] = "ELIMINATED"
            }
            db.collection("rooms").document(roomId).collection("players").document(targetUid)
                .update(targetUpdates).await()

            val evtRef = db.collection("rooms").document(roomId).collection("events").document()
            docPath = evtRef.path
            evtRef.set(
                mapOf(
                    "roomId" to roomId,
                    "senderId" to uid,
                    "targetId" to targetUid,
                    "eventType" to eventType,
                    "damage" to damage.toLong().coerceIn(0L, 200L),
                    "visibility" to "PUBLIC",
                    "message" to message.take(120),
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun leaveRoom(roomId: String, room: MatchRoom?, profile: UserProfile?): Result<Unit> {
        var docPath = "rooms/$roomId"
        return try {
            val uid = requireUserId()
            runCatching {
                db.collection("rooms").document(roomId).collection("players").document(uid).delete().await()
            }
            if (room != null && uid in room.playerIds) {
                val remaining = room.playerIds.filterNot { it == uid }
                if (remaining.isEmpty() && room.hostId == uid) {
                    db.collection("rooms").document(roomId).delete().await()
                } else {
                    db.collection("rooms").document(roomId).update(
                        mapOf(
                            "playerIds" to remaining,
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            }
            if (profile != null) {
                syncPublicPlayer(profile, "LOBBY")
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }

    suspend fun recordMatchResult(won: Boolean, killsDelta: Int, coinsEarned: Int): Result<Unit> {
        var docPath = "users/unauthenticated"
        return try {
            val uid = requireUserId()
            docPath = "users/$uid"
            db.collection("users").document(uid).update(
                mapOf(
                    "matchesPlayed" to FieldValue.increment(1L),
                    "wins" to FieldValue.increment(if (won) 1L else 0L),
                    "eliminations" to FieldValue.increment(killsDelta.toLong().coerceAtLeast(0L)),
                    "coins" to FieldValue.increment(coinsEarned.toLong().coerceAtLeast(0L)),
                    "xp" to FieldValue.increment((if (won) 220L else 95L) + killsDelta * 30L),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }
}
