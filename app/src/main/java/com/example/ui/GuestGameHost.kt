package com.example.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.GameCatalog
import com.example.data.GameModeOption
import com.example.data.LocalGuestStore
import com.example.ui.theme.BorderSubtle
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.GlassPanel
import com.example.ui.theme.HudDarkGlass
import com.example.ui.theme.HudStartYellow
import com.example.ui.theme.HudStrokeBlue
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SunsetGold
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.delay

/**
 * Full playable game experience for users playing without Google Sign-In.
 * Persists coins, XP, level, skins, characters, stats, and settings locally via LocalGuestStore.
 * Never calls signInAnonymously() or touches Firestore; encourages optional Google Sign-In only
 * to protect the account or join real online multiplayer rooms/friends.
 */
@Composable
fun GuestGameHostScreen(
    localStore: LocalGuestStore,
    onGoogleLinked: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember { CredentialManager.create(context) }

    val profile by localStore.profile.collectAsStateWithLifecycle()
    val lastDailyClaim by localStore.lastDailyClaimDay.collectAsStateWithLifecycle()
    val canClaimDaily = lastDailyClaim != LocalGuestStore.todayUtcKey()

    val engineController = remember { GameEngineController() }
    var screen by remember { mutableStateOf(AppScreen.LOBBY) }
    var selectedMode by remember { mutableStateOf(GameModeOption.TRAINING) }
    var muted by remember { mutableStateOf(false) }
    var hud by remember { mutableStateOf(HudState()) }
    var toast by remember { mutableStateOf<String?>(null) }
    var showOnlinePrompt by remember { mutableStateOf(false) }

    fun triggerGoogleSignIn() {
        onGoogleSignInClicked(
            context = context,
            credentialManager = credentialManager,
            scope = scope,
            onAuthSuccess = onGoogleLinked,
            onAuthError = { msg -> toast = msg },
            onAuthCancelled = {}
        )
    }

    fun startLocalMatch() {
        val weapon = GameCatalog.weaponById(profile.selectedWeaponId)
        hud = HudState(magSize = weapon.magSize, ammo = weapon.magSize, phase = "PLANE")
        showOnlinePrompt = false
        screen = AppScreen.MATCH_3D
        engineController.enterMatch(
            uid = "guest_local",
            training = true,
            charId = profile.selectedCharacterId,
            weaponId = profile.selectedWeaponId,
            skinId = profile.selectedWeaponSkinId,
            planeAngleDeg = 28.0,
            zoneCenterX = 0.0,
            zoneCenterZ = 0.0,
            zoneRadius = 160.0,
            sensitivity = profile.sensitivity.toFloat()
        )
    }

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

    LaunchedEffect(toast) {
        if (toast != null) {
            delay(2600L)
            toast = null
        }
    }

    BackHandler(enabled = screen != AppScreen.LOBBY || showOnlinePrompt) {
        when {
            showOnlinePrompt -> showOnlinePrompt = false
            screen == AppScreen.MATCH_3D -> {
                screen = AppScreen.LOBBY
                engineController.enterLobby()
            }
            else -> screen = AppScreen.LOBBY
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        ThreeGameWebView(
            controller = engineController,
            onHudUpdate = { hud = it },
            onLocalTransform = { _, _, _, _, _, _, _, _, _ -> },
            onRemoteHit = { _, _ -> },
            onMatchEnded = { won, kills ->
                localStore.recordMatchResult(won, kills)
                toast = if (won) "Vitória! +220 ouro e XP salvos!" else "Partida concluída! +80 ouro ganhos!"
            },
            modifier = Modifier.fillMaxSize()
        )

        if (screen != AppScreen.MATCH_3D) {
            LobbyChromeOverlay(
                profile = profile,
                currentScreen = screen,
                selectedMode = selectedMode,
                openRoomsCount = 0,
                onlinePlayersCount = 1,
                muted = muted,
                isGuest = true,
                onLinkGoogle = { triggerGoogleSignIn() },
                onNavigate = {
                    engineController.playUiClick()
                    screen = it
                },
                onToggleMute = {
                    muted = !muted
                    engineController.setAudio(profile.masterVolume.toFloat(), muted)
                },
                onSignOut = { triggerGoogleSignIn() },
                onStartPlay = {
                    engineController.playUiClick()
                    if (selectedMode.trainingOnly) {
                        startLocalMatch()
                    } else {
                        showOnlinePrompt = true
                    }
                }
            )
        }

        when (screen) {
            AppScreen.SHOP -> ShopPanel(
                profile = profile,
                onBuyOrEquip = {
                    engineController.playUiClick()
                    val (_, msg) = localStore.purchaseShopItem(it)
                    toast = msg
                },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.CHARACTERS -> CharactersPanel(
                profile = profile,
                onEquip = {
                    engineController.playUiClick()
                    localStore.equipCharacter(it)
                    toast = "Operador equipado: ${GameCatalog.characterById(it).name}"
                },
                onGoShop = { screen = AppScreen.SHOP },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.ARSENAL -> ArsenalPanel(
                profile = profile,
                onEquipWeapon = {
                    engineController.playUiClick()
                    localStore.equipWeapon(it)
                    toast = "Arma equipada: ${GameCatalog.weaponById(it).name}"
                },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.INVENTORY -> InventoryPanel(
                profile = profile,
                onEquipSkin = {
                    engineController.playUiClick()
                    localStore.equipSkin(it)
                    toast = "Visual equipado: ${GameCatalog.skinName(it)}"
                },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.FRIENDS -> FriendsPanel(
                friends = emptyList(),
                discoverablePlayers = emptyList(),
                isGuest = true,
                onLinkGoogle = { triggerGoogleSignIn() },
                onAddFriend = {},
                onRemoveFriend = {},
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.EVENTS -> EventsPanel(
                onOpenModeSelect = { screen = AppScreen.MODE_SELECT },
                onStartTraining = { startLocalMatch() },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.MISSIONS -> {
                val dailyCountdown = rememberUtcDailyCountdown()
                MissionsPanel(
                    profile = profile,
                    countdownText = dailyCountdown,
                    canClaimDaily = canClaimDaily,
                    onClaimDaily = {
                        if (localStore.claimGuestDailyReward()) {
                            engineController.playUiClick()
                            toast = "Recompensa diária: +300 ouro e +250 XP!"
                        }
                    },
                    onStartTraining = { startLocalMatch() },
                    onClose = { screen = AppScreen.LOBBY }
                )
            }
            AppScreen.MAIL -> MailPanel(
                isGuest = true,
                onLinkGoogle = { triggerGoogleSignIn() },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.SETTINGS -> SettingsPanel(
                profile = profile,
                isGuest = true,
                onLinkGoogle = { triggerGoogleSignIn() },
                onSaveName = {
                    if (it.trim().length >= 2) {
                        localStore.updateDisplayName(it)
                        toast = "Codinome salvo!"
                    } else {
                        toast = "Nome deve ter pelo menos 2 caracteres"
                    }
                },
                onSaveSettings = { g, v, s, a ->
                    localStore.updateSettings(g, v, s, a)
                    engineController.setAudio(v, muted)
                    toast = "Configurações salvas!"
                },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.MODE_SELECT -> ModeSelectPanel(
                selected = selectedMode,
                onSelect = {
                    engineController.playUiClick()
                    selectedMode = it
                    screen = AppScreen.LOBBY
                    toast = "Modo selecionado: ${it.label}"
                },
                onClose = { screen = AppScreen.LOBBY }
            )
            AppScreen.MATCH_3D -> MatchHudOverlay(
                hud = hud,
                weaponName = GameCatalog.weaponById(profile.selectedWeaponId).name,
                isTraining = true,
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
                    screen = AppScreen.LOBBY
                    engineController.enterLobby()
                }
            )
            AppScreen.WAITING_ROOM, AppScreen.LOBBY -> Unit
        }

        // Gentle optional dialog when guest selects an online multiplayer mode
        if (showOnlinePrompt) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = HudDarkGlass,
                    border = BorderStroke(1.5.dp, HudStrokeBlue),
                    modifier = Modifier.width(380.dp)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Text(
                            text = "MODO ONLINE",
                            style = MaterialTheme.typography.headlineMedium,
                            color = SunsetGold
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Para jogar ${selectedMode.label} contra outros jogadores reais e salvar sua conta na nuvem, entre com Google. Ou entre direto na Ilha Solaris solo!",
                            style = MaterialTheme.typography.bodyMedium,
                            color = TextSecondary
                        )
                        Spacer(Modifier.height(14.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = {
                                    showOnlinePrompt = false
                                    triggerGoogleSignIn()
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = HudStartYellow, contentColor = ObsidianDeep),
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Text("ENTRAR GOOGLE", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Black))
                            }
                            Button(
                                onClick = { startLocalMatch() },
                                colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue, contentColor = TextPrimary),
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Text("JOGAR COM BOTS", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold))
                            }
                        }
                        Spacer(Modifier.height(6.dp))
                        OutlinedButton(
                            onClick = { showOnlinePrompt = false },
                            border = BorderStroke(1.dp, BorderSubtle),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Text("CANCELAR", color = TextPrimary, style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }
            }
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
                border = BorderStroke(1.dp, SunsetGold)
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
