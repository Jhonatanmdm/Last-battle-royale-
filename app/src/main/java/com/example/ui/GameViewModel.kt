package com.example.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.CombatEvent
import com.example.data.FriendEntry
import com.example.data.GameCatalog
import com.example.data.GameModeOption
import com.example.data.GameRepository
import com.example.data.MatchRoom
import com.example.data.PublicPlayer
import com.example.data.RoomPlayer
import com.example.data.ShopItemDef
import com.example.data.UiState
import com.example.data.UserProfile
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

enum class AppScreen {
    LOBBY,
    SHOP,
    CHARACTERS,
    ARSENAL,
    INVENTORY,
    FRIENDS,
    EVENTS,
    MISSIONS,
    MAIL,
    SETTINGS,
    MODE_SELECT,
    WAITING_ROOM,
    MATCH_3D
}

data class RadarBlip(
    val x: Float = 0f,
    val z: Float = 0f,
    val firing: Boolean = false
)

data class HudState(
    val hp: Int = 100,
    val shield: Int = 60,
    val ammo: Int = 30,
    val magSize: Int = 30,
    val reserveAmmo: Int = 120,
    val reloading: Boolean = false,
    val phase: String = "PLANE", // PLANE | DROPPING | GROUND | ELIMINATED
    val zoneDistance: Int = 0,
    val zoneRadius: Int = 160,
    val inZone: Boolean = true,
    val kills: Int = 0,
    val hits: Int = 0,
    val aliveTargets: Int = 12,
    val matchTimerSec: Int = 0,
    val muted: Boolean = false,
    val aiming: Boolean = false,
    val crouching: Boolean = false,
    val sprintLocked: Boolean = false,
    val selectedWeaponId: String = "ar_valkyrie",
    val playerX: Float = 0f,
    val playerZ: Float = 0f,
    val playerYaw: Float = 0f,
    val zoneCenterX: Float = 0f,
    val zoneCenterZ: Float = 0f,
    val radarBlips: List<RadarBlip> = emptyList(),
    val killFeedText: String = "",
    val killFeedCrit: Boolean = false,
    val grenades: Int = 3,
    val glooWalls: Int = 4,
    val medkits: Int = 2,
    val healing: Boolean = false,
    val healProgress: Float = 0f,
    val streakBanner: String = "",
    val damageDirDeg: Float = -1f,
    val airdropActive: Boolean = false,
    val airdropX: Float = 0f,
    val airdropZ: Float = 0f,
    val matchEnded: Boolean = false,
    val victory: Boolean = false
)

@OptIn(ExperimentalCoroutinesApi::class)
class GameViewModel(
    private val repository: GameRepository,
    val currentUserId: String
) : ViewModel() {

    private val _screen = MutableStateFlow(AppScreen.LOBBY)
    val screen: StateFlow<AppScreen> = _screen.asStateFlow()

    private val _selectedMode = MutableStateFlow(GameModeOption.SQUAD)
    val selectedMode: StateFlow<GameModeOption> = _selectedMode.asStateFlow()

    private val _activeRoomId = MutableStateFlow<String?>(null)
    val activeRoomId: StateFlow<String?> = _activeRoomId.asStateFlow()

    private val _isTrainingSession = MutableStateFlow(false)
    val isTrainingSession: StateFlow<Boolean> = _isTrainingSession.asStateFlow()

    private val _toastMessage = MutableStateFlow<String?>(null)
    val toastMessage: StateFlow<String?> = _toastMessage.asStateFlow()

    private val _countdownRemainingSec = MutableStateFlow(0)
    val countdownRemainingSec: StateFlow<Int> = _countdownRemainingSec.asStateFlow()

    private val _hudState = MutableStateFlow(HudState())
    val hudState: StateFlow<HudState> = _hudState.asStateFlow()

    private var countdownJob: Job? = null
    private var fireSeqCounter = 0

    val profileState: StateFlow<UiState<UserProfile?>> = repository.observeProfile(currentUserId)
        .map<UserProfile?, UiState<UserProfile?>> { UiState.Success(it) }
        .catch { emit(unwrapStreamError(it, "Falha ao carregar perfil")) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val friendsState: StateFlow<UiState<List<FriendEntry>>> = repository.observeFriends(currentUserId)
        .map<List<FriendEntry>, UiState<List<FriendEntry>>> { UiState.Success(it) }
        .catch { emit(unwrapStreamError(it, "Falha ao carregar amigos")) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val publicPlayersState: StateFlow<UiState<List<PublicPlayer>>> = repository.observePublicPlayers(currentUserId)
        .map<List<PublicPlayer>, UiState<List<PublicPlayer>>> { UiState.Success(it) }
        .catch { emit(unwrapStreamError(it, "Falha ao buscar jogadores")) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val publicRoomsState: StateFlow<UiState<List<MatchRoom>>> = repository.observePublicRooms(currentUserId)
        .map<List<MatchRoom>, UiState<List<MatchRoom>>> { UiState.Success(it) }
        .catch { emit(unwrapStreamError(it, "Falha ao buscar salas")) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), UiState.Loading)

    val activeRoomState: StateFlow<MatchRoom?> = _activeRoomId
        .flatMapLatest { rid ->
            if (rid.isNullOrBlank()) flowOf(null)
            else repository.observeRoom(rid, currentUserId).catch { emit(null) }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), null)

    val roomPlayersState: StateFlow<List<RoomPlayer>> = _activeRoomId
        .flatMapLatest { rid ->
            if (rid.isNullOrBlank()) flowOf(emptyList())
            else repository.observeRoomPlayers(rid, currentUserId).catch { emit(emptyList()) }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), emptyList())

    val roomEventsState: StateFlow<List<CombatEvent>> = _activeRoomId
        .flatMapLatest { rid ->
            if (rid.isNullOrBlank()) flowOf(emptyList())
            else repository.observeRoomEvents(rid, currentUserId).catch { emit(emptyList()) }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000L), emptyList())

    init {
        viewModelScope.launch {
            val res = repository.ensureUserProfile()
            if (res.isFailure) {
                showToast("Erro ao inicializar perfil online")
            }
        }
        viewModelScope.launch {
            activeRoomState.collect { room ->
                if (room != null) {
                    if (room.status == "COUNTDOWN" && room.countdownEndsMs > 0L) {
                        startLocalCountdownTicker(room)
                    } else if (room.status == "IN_FLIGHT" && _screen.value == AppScreen.WAITING_ROOM) {
                        countdownJob?.cancel()
                        _isTrainingSession.value = false
                        _screen.value = AppScreen.MATCH_3D
                    } else {
                        countdownJob?.cancel()
                        _countdownRemainingSec.value = 0
                    }
                }
            }
        }
    }

    private fun startLocalCountdownTicker(room: MatchRoom) {
        countdownJob?.cancel()
        countdownJob = viewModelScope.launch {
            while (true) {
                val remMs = room.countdownEndsMs - System.currentTimeMillis()
                val remSec = ((remMs + 999L) / 1000L).toInt().coerceAtLeast(0)
                _countdownRemainingSec.value = remSec
                if (remSec <= 0) {
                    if (room.hostId == currentUserId && room.status == "COUNTDOWN") {
                        repository.updateRoomStatus(room.id, "IN_FLIGHT", 0L)
                    }
                    break
                }
                delay(250L)
            }
        }
    }

    private fun <T> unwrapStreamError(error: Throwable, fallback: String): UiState<T> {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        return UiState.Error(firestoreError?.localizedMessage ?: error.localizedMessage ?: fallback)
    }

    fun navigate(target: AppScreen) {
        _screen.value = target
    }

    fun selectMode(mode: GameModeOption) {
        _selectedMode.value = mode
        _screen.value = AppScreen.LOBBY
        showToast("Modo selecionado: ${mode.label}")
    }

    fun currentProfile(): UserProfile? =
        (profileState.value as? UiState.Success)?.data

    fun showToast(msg: String) {
        _toastMessage.value = msg
    }

    fun clearToast() {
        _toastMessage.value = null
    }

    fun startPlayFlow() {
        val mode = _selectedMode.value
        val profile = currentProfile() ?: UserProfile(userId = currentUserId)
        if (mode.trainingOnly) {
            _isTrainingSession.value = true
            _activeRoomId.value = null
            _hudState.value = HudState(
                magSize = GameCatalog.weaponById(profile.selectedWeaponId).magSize,
                ammo = GameCatalog.weaponById(profile.selectedWeaponId).magSize,
                phase = "PLANE"
            )
            _screen.value = AppScreen.MATCH_3D
            return
        }
        viewModelScope.launch {
            val result = repository.createOrJoinRoom(mode, profile, null)
            result.onSuccess { rid ->
                _isTrainingSession.value = false
                _activeRoomId.value = rid
                _screen.value = AppScreen.WAITING_ROOM
            }.onFailure {
                showToast(it.localizedMessage ?: "Não foi possível abrir a sala")
            }
        }
    }

    fun joinExistingRoom(room: MatchRoom) {
        val profile = currentProfile() ?: UserProfile(userId = currentUserId)
        viewModelScope.launch {
            val mode = GameModeOption.fromId(room.mode)
            _selectedMode.value = mode
            val result = repository.createOrJoinRoom(mode, profile, room.id)
            result.onSuccess { rid ->
                _isTrainingSession.value = false
                _activeRoomId.value = rid
                _screen.value = AppScreen.WAITING_ROOM
                showToast("Entrou na sala ${room.roomCode}")
            }.onFailure {
                showToast(it.localizedMessage ?: "Erro ao entrar na sala")
            }
        }
    }

    fun toggleReady(ready: Boolean) {
        val rid = _activeRoomId.value ?: return
        viewModelScope.launch {
            repository.toggleReady(rid, ready).onFailure {
                showToast("Erro ao atualizar status de pronto")
            }
        }
    }

    fun startRoomCountdown() {
        val room = activeRoomState.value ?: return
        if (room.hostId != currentUserId) return
        if (room.playerIds.size < 2) {
            showToast("Aguarde pelo menos 2 jogadores reais para iniciar online.")
            return
        }
        viewModelScope.launch {
            val endsAt = System.currentTimeMillis() + 5_000L
            repository.updateRoomStatus(room.id, "COUNTDOWN", endsAt).onFailure {
                showToast("Erro ao iniciar contagem regressiva")
            }
        }
    }

    fun leaveWaitingOrMatch() {
        val rid = _activeRoomId.value
        val room = activeRoomState.value
        val profile = currentProfile()
        countdownJob?.cancel()
        _countdownRemainingSec.value = 0
        _isTrainingSession.value = false
        _activeRoomId.value = null
        _screen.value = AppScreen.LOBBY
        if (rid != null) {
            viewModelScope.launch {
                repository.leaveRoom(rid, room, profile)
            }
        }
    }

    fun equipCharacter(charId: String) {
        val profile = currentProfile() ?: return
        val validChars = listOf("chimpanski", "kaelen", "bonebruiser", "defiers_anthem")
        val normalized = if (charId in validChars) charId else "chimpanski"
        viewModelScope.launch {
            repository.updateProfileFields(
                mapOf(
                    "selectedCharacterId" to normalized,
                    "ownedCharacterIds" to validChars
                )
            ).onSuccess {
                repository.syncPublicPlayer(profile.copy(selectedCharacterId = normalized), "LOBBY")
                showToast("Operador equipado: ${GameCatalog.characterById(normalized).name}")
            }
        }
    }

    fun equipWeapon(weaponId: String) {
        viewModelScope.launch {
            repository.updateProfileFields(mapOf("selectedWeaponId" to weaponId)).onSuccess {
                showToast("Arma equipada: ${GameCatalog.weaponById(weaponId).name}")
            }
        }
    }

    fun equipSkin(skinId: String) {
        val profile = currentProfile() ?: return
        if (skinId !in profile.ownedSkinIds) {
            showToast("Adquira este visual na Loja")
            return
        }
        viewModelScope.launch {
            repository.updateProfileFields(mapOf("selectedWeaponSkinId" to skinId)).onSuccess {
                repository.syncPublicPlayer(profile.copy(selectedWeaponSkinId = skinId), "LOBBY")
                showToast("Visual equipado: ${GameCatalog.skinName(skinId)}")
            }
        }
    }

    fun purchaseShopItem(item: ShopItemDef) {
        val profile = currentProfile() ?: return
        if (item.kind == "CHARACTER" && item.targetId in profile.ownedCharacterIds) {
            equipCharacter(item.targetId)
            return
        }
        if (item.kind == "SKIN" && item.targetId in profile.ownedSkinIds) {
            equipSkin(item.targetId)
            return
        }
        if (profile.coins < item.priceCoins) {
            showToast("Ouro insuficiente (${item.priceCoins} necessário)")
            return
        }
        val newCoins = (profile.coins - item.priceCoins).coerceAtLeast(0L)
        val updates = mutableMapOf<String, Any>("coins" to newCoins)
        if (item.kind == "CHARACTER") {
            updates["ownedCharacterIds"] = (profile.ownedCharacterIds + item.targetId).distinct()
            updates["selectedCharacterId"] = item.targetId
        } else {
            updates["ownedSkinIds"] = (profile.ownedSkinIds + item.targetId).distinct()
            updates["selectedWeaponSkinId"] = item.targetId
        }
        viewModelScope.launch {
            repository.updateProfileFields(updates).onSuccess {
                showToast("${item.name} desbloqueado e equipado!")
            }.onFailure {
                showToast("Falha na compra")
            }
        }
    }

    fun updateDisplayName(newName: String) {
        val clean = newName.trim().take(24)
        if (clean.length < 2) {
            showToast("Nome deve ter pelo menos 2 caracteres")
            return
        }
        val profile = currentProfile() ?: return
        viewModelScope.launch {
            repository.updateProfileFields(mapOf("displayName" to clean)).onSuccess {
                repository.syncPublicPlayer(profile.copy(displayName = clean), "LOBBY")
                showToast("Codinome salvo!")
            }
        }
    }

    fun updateSettings(graphics: String, volume: Float, sensitivity: Float, autoAim: Boolean) {
        viewModelScope.launch {
            repository.updateProfileFields(
                mapOf(
                    "graphicsQuality" to graphics,
                    "masterVolume" to volume.toDouble().coerceIn(0.0, 1.0),
                    "sensitivity" to sensitivity.toDouble().coerceIn(0.2, 2.5),
                    "autoAimEnabled" to autoAim
                )
            ).onSuccess {
                showToast("Configurações salvas!")
            }
        }
    }

    fun addFriend(player: PublicPlayer) {
        viewModelScope.launch {
            repository.addFriend(player).onSuccess {
                showToast("${player.displayName} adicionado aos amigos!")
            }.onFailure {
                showToast(it.localizedMessage ?: "Não foi possível adicionar amigo")
            }
        }
    }

    fun removeFriend(friendUid: String) {
        viewModelScope.launch {
            repository.removeFriend(friendUid).onSuccess {
                showToast("Amigo removido")
            }
        }
    }

    fun updateHudFromWeb(hud: HudState) {
        _hudState.value = hud
    }

    fun syncTransformToFirestore(
        phase: String,
        posX: Double,
        posY: Double,
        posZ: Double,
        yaw: Double,
        hp: Int,
        ammo: Int,
        kills: Int,
        fired: Boolean
    ) {
        val rid = _activeRoomId.value ?: return
        if (_isTrainingSession.value) return
        if (fired) fireSeqCounter++
        viewModelScope.launch {
            repository.updatePlayerTransform(rid, phase, posX, posY, posZ, yaw, hp, ammo, kills, fireSeqCounter)
        }
    }

    fun reportHitOnRemotePlayer(targetUid: String, damage: Int) {
        val rid = _activeRoomId.value ?: return
        val target = roomPlayersState.value.firstOrNull { it.playerId == targetUid } ?: return
        val newHp = (target.hp.toInt() - damage).coerceAtLeast(0)
        val evtType = if (newHp == 0) "ELIM" else "HIT"
        val msg = if (newHp == 0) "Eliminou ${target.displayName}" else "Acertou ${target.displayName} (-$damage)"
        viewModelScope.launch {
            repository.sendCombatHit(rid, targetUid, damage, newHp, evtType, msg)
        }
    }

    fun recordTrainingOrMatchEnd(won: Boolean, kills: Int) {
        val coins = if (won) 200 else 60
        viewModelScope.launch {
            repository.recordMatchResult(won, kills, coins)
        }
    }

    fun claimDailyReward(onClaimed: () -> Unit) {
        val profile = currentProfile() ?: return
        val totalXp = profile.xp + 250L
        val newLevel = profile.level + (totalXp / 1000L)
        val newXp = totalXp % 1000L
        val newCoins = profile.coins + 300L
        viewModelScope.launch {
            repository.updateProfileFields(
                mapOf(
                    "coins" to newCoins,
                    "xp" to newXp,
                    "level" to newLevel
                )
            ).onSuccess {
                onClaimed()
                showToast("Recompensa diária: +300 ouro e +250 XP!")
            }.onFailure {
                showToast("Falha ao resgatar recompensa diária")
            }
        }
    }
}
