package com.example

import android.content.pm.ActivityInfo
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.data.GameCatalog
import com.example.data.GameModeOption
import com.example.data.GameRepository
import com.example.data.LocalGuestStore
import com.example.data.UiState
import com.example.data.UserProfile
import com.example.ui.AppScreen
import com.example.ui.ArsenalPanel
import com.example.ui.AuthScreen
import com.example.ui.CharactersPanel
import com.example.ui.EventsPanel
import com.example.ui.FriendsPanel
import com.example.ui.GameEngineController
import com.example.ui.GameViewModel
import com.example.ui.GuestGameHostScreen
import com.example.ui.InventoryPanel
import com.example.ui.LoadingEntryScreen
import com.example.ui.LobbyChromeOverlay
import com.example.ui.MailPanel
import com.example.ui.MatchHudOverlay
import com.example.ui.MissionsPanel
import com.example.ui.ModeSelectPanel
import com.example.ui.SettingsPanel
import com.example.ui.ShopPanel
import com.example.ui.ThreeGameWebView
import com.example.ui.WaitingRoomOverlay
import com.example.ui.rememberUtcDailyCountdown
import com.example.ui.signOutUser
import com.example.ui.theme.AmberGold
import com.example.ui.theme.GlassPanel
import com.example.ui.theme.LastBattleRoyaleTheme
import com.example.ui.theme.TextPrimary
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        enableEdgeToEdge()
        hideSystemBars()

        setContent {
            LastBattleRoyaleTheme {
                AppRoot()
            }
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    private fun hideSystemBars() {
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }
}

@Composable
private fun AppRoot() {
    val context = LocalContext.current
    val localStore = remember { LocalGuestStore(context) }

    var splashFinished by remember { mutableStateOf(false) }
    var currentUser by remember { mutableStateOf(Firebase.auth.currentUser) }
    var playAsGuest by remember { mutableStateOf(false) }

    DisposableEffect(Unit) {
        val listener = FirebaseAuth.AuthStateListener { auth ->
            currentUser = auth.currentUser
        }
        Firebase.auth.addAuthStateListener(listener)
        onDispose { Firebase.auth.removeAuthStateListener(listener) }
    }

    if (!splashFinished) {
        LoadingEntryScreen(onFinished = { splashFinished = true })
        return
    }

    val user = currentUser
    if (user != null) {
        key(user.uid) {
            GameHostScreen(currentUserId = user.uid, localStore = localStore)
        }
    } else if (playAsGuest) {
        GuestGameHostScreen(
            localStore = localStore,
            onGoogleLinked = {
                currentUser = Firebase.auth.currentUser
                playAsGuest = false
            }
        )
    } else {
        AuthScreen(
            onAuthSuccess = {
                currentUser = Firebase.auth.currentUser
                playAsGuest = false
            },
            onContinueWithoutGoogle = {
                playAsGuest = true
            }
        )
    }
}

@Composable
private fun GameHostScreen(
    currentUserId: String,
    localStore: LocalGuestStore
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember { CredentialManager.create(context) }

    val vm: GameViewModel = viewModel(
        key = currentUserId,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY])
                val dbId = app.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(dbId)
                GameViewModel(GameRepository(db), currentUserId)
            }
        }
    )

    val engineController = remember { GameEngineController() }
    val screen by vm.screen.collectAsStateWithLifecycle()
    val selectedMode by vm.selectedMode.collectAsStateWithLifecycle()
    val profileUi by vm.profileState.collectAsStateWithLifecycle()
    val friendsUi by vm.friendsState.collectAsStateWithLifecycle()
    val publicPlayersUi by vm.publicPlayersState.collectAsStateWithLifecycle()
    val publicRoomsUi by vm.publicRoomsState.collectAsStateWithLifecycle()
    val activeRoom by vm.activeRoomState.collectAsStateWithLifecycle()
    val roomPlayers by vm.roomPlayersState.collectAsStateWithLifecycle()
    val countdownSec by vm.countdownRemainingSec.collectAsStateWithLifecycle()
    val hud by vm.hudState.collectAsStateWithLifecycle()
    val isTraining by vm.isTrainingSession.collectAsStateWithLifecycle()
    val toast by vm.toastMessage.collectAsStateWithLifecycle()

    var muted by remember { mutableStateOf(false) }
    var canClaimDaily by remember(currentUserId) {
        mutableStateOf(localStore.canClaimDailyToday(currentUserId))
    }

    val profile = (profileUi as? UiState.Success)?.data ?: UserProfile(userId = currentUserId)
    val friends = (friendsUi as? UiState.Success)?.data ?: emptyList()
    val publicPlayers = (publicPlayersUi as? UiState.Success)?.data ?: emptyList()
    val openRooms = (publicRoomsUi as? UiState.Success)?.data ?: emptyList()

    LaunchedEffect(
        screen,
        profile.selectedCharacterId,
        profile.selectedWeaponId,
        profile.selectedWeaponSkinId,
        profile.masterVolume,
        profile.sensitivity,
        muted
    ) {
        if (screen != AppScreen.MATCH_3D) {
            val subMode = when (screen) {
                AppScreen.ARSENAL -> "ARSENAL"
                AppScreen.CHARACTERS -> "CHARACTERS"
                AppScreen.SHOP -> "SHOP"
                AppScreen.INVENTORY -> "INVENTORY"
                else -> "LOBBY"
            }
            engineController.setLobbyState(
                charId = profile.selectedCharacterId,
                weaponId = profile.selectedWeaponId,
                skinId = profile.selectedWeaponSkinId,
                subMode = subMode,
                volume = profile.masterVolume.toFloat(),
                muted = muted,
                sensitivity = profile.sensitivity.toFloat()
            )
        }
    }

    LaunchedEffect(screen, isTraining, activeRoom?.id) {
        if (screen == AppScreen.MATCH_3D) {
            val room = activeRoom
            engineController.enterMatch(
                uid = currentUserId,
                training = isTraining,
                charId = profile.selectedCharacterId,
                weaponId = profile.selectedWeaponId,
                skinId = profile.selectedWeaponSkinId,
                planeAngleDeg = room?.planeAngleDeg ?: 28.0,
                zoneCenterX = room?.zoneCenterX ?: 0.0,
                zoneCenterZ = room?.zoneCenterZ ?: 0.0,
                zoneRadius = room?.zoneRadius ?: 160.0,
                sensitivity = profile.sensitivity.toFloat()
            )
        }
    }

    LaunchedEffect(screen, roomPlayers, isTraining) {
        if (screen == AppScreen.MATCH_3D && !isTraining) {
            engineController.syncRemotePlayers(roomPlayers)
        }
    }

    LaunchedEffect(toast) {
        if (toast != null) {
            delay(2600L)
            vm.clearToast()
        }
    }

    BackHandler(enabled = screen != AppScreen.LOBBY) {
        when (screen) {
            AppScreen.WAITING_ROOM, AppScreen.MATCH_3D -> {
                vm.leaveWaitingOrMatch()
                engineController.enterLobby()
            }
            else -> vm.navigate(AppScreen.LOBBY)
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        ThreeGameWebView(
            controller = engineController,
            onHudUpdate = { vm.updateHudFromWeb(it) },
            onLocalTransform = { phase, x, y, z, yaw, hp, ammo, kills, fired ->
                vm.syncTransformToFirestore(phase, x, y, z, yaw, hp, ammo, kills, fired)
            },
            onRemoteHit = { targetUid, damage ->
                vm.reportHitOnRemotePlayer(targetUid, damage)
            },
            onMatchEnded = { won, kills ->
                vm.recordTrainingOrMatchEnd(won, kills)
            },
            modifier = Modifier.fillMaxSize()
        )

        if (screen != AppScreen.MATCH_3D && screen != AppScreen.WAITING_ROOM) {
            LobbyChromeOverlay(
                profile = profile,
                currentScreen = screen,
                selectedMode = selectedMode,
                openRoomsCount = openRooms.size,
                onlinePlayersCount = publicPlayers.size + 1,
                muted = muted,
                onNavigate = {
                    engineController.playUiClick()
                    vm.navigate(it)
                },
                onToggleMute = {
                    muted = !muted
                    engineController.setAudio(profile.masterVolume.toFloat(), muted)
                },
                onSignOut = {
                    signOutUser(credentialManager, scope)
                },
                onStartPlay = {
                    engineController.playUiClick()
                    vm.startPlayFlow()
                }
            )
        }

        when (screen) {
            AppScreen.SHOP -> ShopPanel(
                profile = profile,
                onBuyOrEquip = {
                    engineController.playUiClick()
                    vm.purchaseShopItem(it)
                },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.CHARACTERS -> CharactersPanel(
                profile = profile,
                onEquip = {
                    engineController.playUiClick()
                    vm.equipCharacter(it)
                },
                onGoShop = { vm.navigate(AppScreen.SHOP) },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.ARSENAL -> ArsenalPanel(
                profile = profile,
                onEquipWeapon = {
                    engineController.playUiClick()
                    vm.equipWeapon(it)
                },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.INVENTORY -> InventoryPanel(
                profile = profile,
                onEquipSkin = {
                    engineController.playUiClick()
                    vm.equipSkin(it)
                },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.FRIENDS -> FriendsPanel(
                friends = friends,
                discoverablePlayers = publicPlayers,
                onAddFriend = { vm.addFriend(it) },
                onRemoveFriend = { vm.removeFriend(it) },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.EVENTS -> EventsPanel(
                onOpenModeSelect = { vm.navigate(AppScreen.MODE_SELECT) },
                onStartTraining = {
                    vm.selectMode(GameModeOption.TRAINING)
                    vm.startPlayFlow()
                },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.MISSIONS -> {
                val dailyCountdown = rememberUtcDailyCountdown()
                MissionsPanel(
                    profile = profile,
                    countdownText = dailyCountdown,
                    canClaimDaily = canClaimDaily,
                    onClaimDaily = {
                        if (canClaimDaily) {
                            vm.claimDailyReward {
                                localStore.markDailyClaimedToday(currentUserId)
                                canClaimDaily = false
                                engineController.playUiClick()
                            }
                        }
                    },
                    onStartTraining = {
                        vm.selectMode(GameModeOption.TRAINING)
                        vm.startPlayFlow()
                    },
                    onClose = { vm.navigate(AppScreen.LOBBY) }
                )
            }
            AppScreen.MAIL -> MailPanel(
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.SETTINGS -> SettingsPanel(
                profile = profile,
                onSaveName = { vm.updateDisplayName(it) },
                onSaveSettings = { g, v, s, a ->
                    vm.updateSettings(g, v, s, a)
                    engineController.setAudio(v, muted)
                },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.MODE_SELECT -> ModeSelectPanel(
                selected = selectedMode,
                onSelect = {
                    engineController.playUiClick()
                    vm.selectMode(it)
                },
                onClose = { vm.navigate(AppScreen.LOBBY) }
            )
            AppScreen.WAITING_ROOM -> WaitingRoomOverlay(
                room = activeRoom,
                players = roomPlayers,
                openRooms = openRooms,
                currentUserId = currentUserId,
                countdownSec = countdownSec,
                onToggleReady = { vm.toggleReady(it) },
                onStartCountdown = { vm.startRoomCountdown() },
                onJoinRoom = { vm.joinExistingRoom(it) },
                onSwitchTraining = {
                    vm.leaveWaitingOrMatch()
                    vm.selectMode(GameModeOption.TRAINING)
                    vm.startPlayFlow()
                },
                onLeave = {
                    vm.leaveWaitingOrMatch()
                    engineController.enterLobby()
                }
            )
            AppScreen.MATCH_3D -> MatchHudOverlay(
                hud = hud,
                weaponName = GameCatalog.weaponById(profile.selectedWeaponId).name,
                isTraining = isTraining,
                muted = muted,
                onJoystick = { jx, jy -> engineController.setJoystick(jx, jy) },
                onFireChanged = { active -> engineController.setFiring(active) },
                onToggleAim = { engineController.toggleAim() },
                onToggleCrouch = { engineController.toggleCrouch() },
                onToggleSprint = { active -> engineController.setSprintLock(active) },
                onSwitchWeapon = { wId -> engineController.switchWeapon(wId) },
                onJump = { engineController.jump() },
                onReload = { engineController.reload() },
                onThrowGrenade = { engineController.throwGrenade() },
                onDeployGloo = { engineController.deployGlooWall() },
                onUseMedkit = { engineController.useMedkit() },
                onEject = { engineController.eject() },
                onToggleMute = {
                    muted = !muted
                    engineController.setAudio(profile.masterVolume.toFloat(), muted)
                },
                onLeave = {
                    vm.leaveWaitingOrMatch()
                    engineController.enterLobby()
                }
            )
            AppScreen.LOBBY -> Unit
        }

        AnimatedVisibility(
            visible = toast != null,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 56.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = GlassPanel,
                border = BorderStroke(1.dp, AmberGold)
            ) {
                Text(
                    text = toast.orEmpty(),
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 7.dp)
                )
            }
        }
    }
}
