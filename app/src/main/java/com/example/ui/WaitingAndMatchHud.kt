package com.example.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.filled.AcUnit
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.CenterFocusStrong
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DirectionsRun
import androidx.compose.material.icons.filled.FlightTakeoff
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.MedicalServices
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.VolumeOff
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.Whatshot
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.GameCatalog
import com.example.data.MatchRoom
import com.example.data.RoomPlayer
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BorderAmber
import com.example.ui.theme.BorderCyan
import com.example.ui.theme.BorderSubtle
import com.example.ui.theme.CarbonBase
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CyberCyan
import com.example.ui.theme.EmeraldReady
import com.example.ui.theme.GlassPanel
import com.example.ui.theme.MoltenOrange
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.SolarYellow
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

@Composable
fun WaitingRoomOverlay(
    room: MatchRoom?,
    players: List<RoomPlayer>,
    openRooms: List<MatchRoom>,
    currentUserId: String,
    countdownSec: Int,
    onToggleReady: (Boolean) -> Unit,
    onStartCountdown: () -> Unit,
    onJoinRoom: (MatchRoom) -> Unit,
    onSwitchTraining: () -> Unit,
    onLeave: () -> Unit
) {
    val myPlayer = players.firstOrNull { it.playerId == currentUserId }
    val isHost = room?.hostId == currentUserId
    val isReady = myPlayer?.ready == true

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xB8070A11))
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxSize(),
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Left: Active Room Squad Roster
            Surface(
                modifier = Modifier
                    .weight(1.35f)
                    .fillMaxHeight(),
                shape = RoundedCornerShape(12.dp),
                color = GlassPanel,
                border = BorderStroke(1.dp, BorderAmber)
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "SALA DE ESPERA • ${room?.mode ?: "MATCHMAKING"}",
                                style = MaterialTheme.typography.headlineMedium,
                                color = AmberGold
                            )
                            Text(
                                text = "Código: ${room?.roomCode ?: "..."}  •  Mapa: ${room?.mapName ?: "Ilha Solaris"}  •  ${players.size}/${room?.maxPlayers ?: 8} jogadores online",
                                style = MaterialTheme.typography.labelSmall,
                                color = CyberCyan
                            )
                        }
                        if (countdownSec > 0) {
                            Surface(color = MoltenOrange, shape = RoundedCornerShape(8.dp)) {
                                Text(
                                    text = "DECOLAGEM EM ${countdownSec}s",
                                    style = MaterialTheme.typography.headlineMedium,
                                    color = ObsidianDeep,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }

                    Spacer(Modifier.height(10.dp))

                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        items(players, key = { it.playerId }) { p ->
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = SlateElevated,
                                border = BorderStroke(1.dp, if (p.ready) EmeraldReady else BorderSubtle)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Surface(
                                        shape = RoundedCornerShape(4.dp),
                                        color = AmberGold.copy(alpha = 0.2f)
                                    ) {
                                        Text(
                                            text = "EQ.${p.teamSlot}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = AmberGold,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                    Spacer(Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = p.displayName + if (p.playerId == room?.hostId) " (HOST)" else "",
                                            style = MaterialTheme.typography.titleMedium,
                                            color = TextPrimary
                                        )
                                        Text(
                                            text = "${GameCatalog.characterById(p.characterId).name} • ${GameCatalog.weaponById(p.weaponId).name}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = TextSecondary
                                        )
                                    }
                                    if (p.ready) {
                                        Icon(Icons.Filled.CheckCircle, "Pronto", tint = EmeraldReady)
                                    } else {
                                        Text("AGUARDANDO", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                    }
                                }
                            }
                        }

                        if (players.size < 2) {
                            item {
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = CarbonBase,
                                    border = BorderStroke(1.dp, BorderCyan.copy(alpha = 0.5f))
                                ) {
                                    Column(modifier = Modifier.padding(12.dp)) {
                                        Text(
                                            text = "Aguardando jogadores online...",
                                            style = MaterialTheme.typography.titleMedium,
                                            color = CyberCyan
                                        )
                                        Text(
                                            text = "Compartilhe o código ${room?.roomCode ?: ""} com amigos para jogar online, ou entre agora no modo BR com 11 bots inteligentes.",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = TextSecondary
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = onLeave,
                            border = BorderStroke(1.dp, CrimsonAlert),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Text("SAIR", color = CrimsonAlert, style = MaterialTheme.typography.labelLarge)
                        }
                        Button(
                            onClick = { onToggleReady(!isReady) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (isReady) SlateElevated else EmeraldReady,
                                contentColor = if (isReady) TextPrimary else ObsidianDeep
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                        ) {
                            Text(if (isReady) "CANCELAR PRONTO" else "ESTOU PRONTO", style = MaterialTheme.typography.labelLarge)
                        }
                        if (isHost) {
                            Button(
                                onClick = onStartCountdown,
                                colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                            ) {
                                Text("INICIAR PARTIDA", style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
            }

            // Right: Other open rooms + BR com bots shortcut
            Surface(
                modifier = Modifier
                    .weight(0.9f)
                    .fillMaxHeight(),
                shape = RoundedCornerShape(12.dp),
                color = GlassPanel,
                border = BorderStroke(1.dp, BorderSubtle)
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Groups, null, tint = CyberCyan, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("SALAS ABERTAS", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                    }
                    Spacer(Modifier.height(8.dp))
                    LazyColumn(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val others = openRooms.filter { it.id != room?.id && it.status in listOf("WAITING", "COUNTDOWN") }
                        if (others.isEmpty()) {
                            item {
                                Text(
                                    "Nenhuma outra sala pública aberta agora.",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextSecondary
                                )
                            }
                        } else {
                            items(others, key = { it.id }) { other ->
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = SlateElevated,
                                    border = BorderStroke(1.dp, BorderSubtle),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable { onJoinRoom(other) }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(10.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column {
                                            Text("Sala ${other.roomCode} • ${other.mode}", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                            Text("${other.playerIds.size}/${other.maxPlayers} online", style = MaterialTheme.typography.labelSmall, color = EmeraldReady)
                                        }
                                        Text("ENTRAR", style = MaterialTheme.typography.labelLarge, color = AmberGold)
                                    }
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(8.dp))
                    Button(
                        onClick = onSwitchTraining,
                        colors = ButtonDefaults.buttonColors(containerColor = CyberCyan, contentColor = ObsidianDeep),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Text("JOGAR BR COM BOTS (12)", style = MaterialTheme.typography.labelLarge)
                    }
                }
            }
        }
    }
}

@Composable
fun MatchHudOverlay(
    hud: HudState,
    weaponName: String,
    isTraining: Boolean,
    muted: Boolean,
    onJoystick: (Float, Float) -> Unit,
    onFireChanged: (Boolean) -> Unit,
    onToggleAim: () -> Unit,
    onToggleCrouch: () -> Unit,
    onToggleSprint: (Boolean) -> Unit,
    onSwitchWeapon: (String) -> Unit,
    onJump: () -> Unit,
    onReload: () -> Unit,
    onThrowGrenade: () -> Unit = {},
    onDeployGloo: () -> Unit = {},
    onUseMedkit: () -> Unit = {},
    onEject: () -> Unit,
    onToggleMute: () -> Unit,
    onLeave: () -> Unit
) {
    val activeWeaponName = remember(hud.selectedWeaponId, weaponName) {
        GameCatalog.weaponById(hud.selectedWeaponId).name.ifEmpty { weaponName }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(12.dp)
    ) {
        // CENTER CROSSHAIR (only on ground)
        if (hud.phase == "GROUND" && !hud.matchEnded) {
            CrosshairReticle(
                tight = hud.aiming,
                modifier = Modifier.align(Alignment.Center)
            )
            // Directional damage indicator arc around center crosshair
            if (hud.damageDirDeg >= 0f) {
                Canvas(
                    modifier = Modifier
                        .size(164.dp)
                        .align(Alignment.Center)
                ) {
                    drawArc(
                        color = CrimsonAlert.copy(alpha = 0.85f),
                        startAngle = hud.damageDirDeg - 115f,
                        sweepAngle = 50f,
                        useCenter = false,
                        topLeft = Offset(10f, 10f),
                        size = Size(size.width - 20f, size.height - 20f),
                        style = Stroke(width = 7f, cap = StrokeCap.Round)
                    )
                }
            }
        }

        // KILL STREAK CELEBRATION BANNER
        if (hud.streakBanner.isNotEmpty() && !hud.matchEnded) {
            Surface(
                modifier = Modifier
                    .align(Alignment.Center)
                    .padding(bottom = 140.dp),
                shape = RoundedCornerShape(10.dp),
                color = Color(0xE67C2D12),
                border = BorderStroke(1.5.dp, SolarYellow)
            ) {
                Text(
                    text = hud.streakBanner,
                    style = MaterialTheme.typography.headlineMedium.copy(
                        fontWeight = FontWeight.Black,
                        fontSize = 20.sp,
                        letterSpacing = 1.4.sp
                    ),
                    color = SolarYellow,
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 6.dp)
                )
            }
        }

        // HEALING CAST BAR
        if (hud.healing && !hud.matchEnded) {
            Column(
                modifier = Modifier
                    .align(Alignment.Center)
                    .padding(top = 128.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color(0xDD064E3B),
                    border = BorderStroke(1.dp, EmeraldReady)
                ) {
                    Column(
                        modifier = Modifier
                            .width(156.dp)
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("USANDO KIT MÉDICO...", style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Black), color = EmeraldReady)
                        Spacer(Modifier.height(4.dp))
                        LinearProgressIndicator(
                            progress = { hud.healProgress.coerceIn(0f, 1f) },
                            color = EmeraldReady,
                            trackColor = Color(0x33FFFFFF),
                            modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(3.dp))
                        )
                    }
                }
            }
        }

        // TOP-LEFT: Tactical Mini-Map Radar
        if (!hud.matchEnded) {
            TacticalMiniMap(
                hud = hud,
                modifier = Modifier.align(Alignment.TopStart)
            )
        }

        // TOP-CENTER: Status badges + floating kill feed
        Column(
            modifier = Modifier.align(Alignment.TopCenter),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                HudPill(if (isTraining) "BR BOTS" else "ONLINE", if (isTraining) CyberCyan else EmeraldReady)
                HudPill("VIVOS: ${hud.aliveTargets}", AmberGold)
                HudPill("ELIMS: ${hud.kills}", MoltenOrange)
                HudPill("ZONA: ${hud.zoneRadius}m", if (hud.inZone) CyberCyan else CrimsonAlert)
                val mins = hud.matchTimerSec / 60
                val secs = hud.matchTimerSec % 60
                HudPill("%02d:%02d".format(mins, secs), TextPrimary)
            }
            if (hud.killFeedText.isNotEmpty() && !hud.matchEnded) {
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (hud.killFeedCrit) Color(0xD9991B1B) else Color(0xCC070A11),
                    border = BorderStroke(1.dp, if (hud.killFeedCrit) AmberGold else BorderSubtle)
                ) {
                    Text(
                        text = hud.killFeedText,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.Black,
                            fontSize = 11.sp
                        ),
                        color = if (hud.killFeedCrit) SolarYellow else TextPrimary,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
            }
        }

        // TOP-RIGHT: Audio mute + Leave match
        Row(
            modifier = Modifier.align(Alignment.TopEnd),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(shape = CircleShape, color = GlassPanel, border = BorderStroke(1.dp, BorderSubtle)) {
                IconButton(onClick = onToggleMute) {
                    Icon(
                        if (muted) Icons.Filled.VolumeOff else Icons.Filled.VolumeUp,
                        contentDescription = "Áudio",
                        tint = if (muted) MoltenOrange else TextPrimary,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
            Surface(shape = CircleShape, color = GlassPanel, border = BorderStroke(1.dp, CrimsonAlert.copy(alpha = 0.6f))) {
                IconButton(onClick = onLeave, modifier = Modifier.testTag("leave_match_button")) {
                    Icon(
                        Icons.AutoMirrored.Filled.ExitToApp,
                        contentDescription = "Sair da partida",
                        tint = CrimsonAlert,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }

        // PLANE EJECT CTA
        if (hud.phase == "PLANE" && !hud.matchEnded) {
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 26.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "SOBREVOANDO ILHA SOLARIS",
                    style = MaterialTheme.typography.labelSmall,
                    color = SolarYellow
                )
                Spacer(Modifier.height(6.dp))
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = Color.Transparent,
                    border = BorderStroke(2.dp, Color(0xFFFDE68A)),
                    modifier = Modifier
                        .height(54.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(Brush.horizontalGradient(listOf(AmberGold, MoltenOrange)))
                        .clickable(onClick = onEject)
                        .testTag("eject_plane_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 24.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Filled.FlightTakeoff, null, tint = ObsidianDeep, modifier = Modifier.size(24.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(
                            "SALTAR DO AVIÃO",
                            style = MaterialTheme.typography.headlineMedium.copy(fontWeight = FontWeight.Black),
                            color = ObsidianDeep
                        )
                    }
                }
            }
        }

        // DROPPING hint
        if (hud.phase == "DROPPING" && !hud.matchEnded) {
            Surface(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 56.dp),
                shape = RoundedCornerShape(6.dp),
                color = GlassPanel,
                border = BorderStroke(1.dp, BorderCyan)
            ) {
                Text(
                    text = "PARAQUEDAS ABERTO • Direcione o pouso com o joystick",
                    style = MaterialTheme.typography.labelSmall,
                    color = CyberCyan,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                )
            }
        }

        // LEFT: Sprint Lock + Left Fire Button (Free Fire style) + Virtual Joystick
        if ((hud.phase == "GROUND" || hud.phase == "DROPPING") && !hud.matchEnded) {
            Column(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(start = 8.dp, bottom = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                if (hud.phase == "GROUND") {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        CombatIconCircle(
                            icon = Icons.Filled.DirectionsRun,
                            desc = "Correr automático",
                            active = hud.sprintLocked,
                            accent = EmeraldReady,
                            onClick = { onToggleSprint(!hud.sprintLocked) }
                        )
                        Box(
                            modifier = Modifier
                                .size(52.dp)
                                .clip(CircleShape)
                                .background(Brush.radialGradient(listOf(MoltenOrange.copy(alpha = 0.85f), Color(0xCC991B1B))))
                                .pointerInput(Unit) {
                                    detectTapGestures(
                                        onPress = {
                                            onFireChanged(true)
                                            tryAwaitRelease()
                                            onFireChanged(false)
                                        }
                                    )
                                }
                                .testTag("left_fire_button"),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Filled.Whatshot, contentDescription = "Atirar esquerdo", tint = ObsidianDeep, modifier = Modifier.size(22.dp))
                        }
                    }
                }
                VirtualJoystick(onMove = onJoystick)
            }
        }

        // BOTTOM-CENTER: HP, Shield, Ammo + Quick 4-Weapon Switcher
        if (hud.phase == "GROUND" && !hud.matchEnded) {
            Column(
                modifier = Modifier.align(Alignment.BottomCenter),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    GameCatalog.weapons.forEach { w ->
                        val active = w.id == hud.selectedWeaponId
                        val shortName = when (w.id) {
                            "ar_valkyrie" -> "VX-47"
                            "smg_pulse" -> "K-9"
                            "dmr_solaris" -> "S-12"
                            else -> "T-8"
                        }
                        Box(
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .clickable { onSwitchWeapon(w.id) }
                                .testTag("weapon_tab_${w.id}"),
                            contentAlignment = Alignment.Center
                        ) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = if (active) AmberGold else GlassPanel,
                                border = BorderStroke(1.dp, if (active) Color.White else BorderSubtle),
                                modifier = Modifier.height(30.dp)
                            ) {
                                Box(
                                    modifier = Modifier.padding(horizontal = 10.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = shortName,
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Black, fontSize = 10.sp),
                                        color = if (active) ObsidianDeep else TextPrimary
                                    )
                                }
                            }
                        }
                    }
                }
                Surface(
                    modifier = Modifier.width(236.dp),
                    shape = RoundedCornerShape(10.dp),
                    color = GlassPanel,
                    border = BorderStroke(1.dp, BorderSubtle)
                ) {
                    Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(activeWeaponName, style = MaterialTheme.typography.labelSmall, color = AmberGold)
                            Text(
                                text = if (hud.reloading) "RECARREGANDO..." else "${hud.ammo} / ${hud.reserveAmmo}",
                                style = MaterialTheme.typography.labelLarge,
                                color = if (hud.ammo <= 5) CrimsonAlert else TextPrimary
                            )
                        }
                        Spacer(Modifier.height(3.dp))
                        LinearProgressIndicator(
                            progress = { (hud.shield / 100f).coerceIn(0f, 1f) },
                            color = CyberCyan,
                            trackColor = Color(0x33FFFFFF),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(5.dp)
                                .clip(RoundedCornerShape(3.dp))
                        )
                        Spacer(Modifier.height(3.dp))
                        LinearProgressIndicator(
                            progress = { (hud.hp / 100f).coerceIn(0f, 1f) },
                            color = if (hud.hp > 35) EmeraldReady else CrimsonAlert,
                            trackColor = Color(0x33FFFFFF),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(8.dp)
                                .clip(RoundedCornerShape(4.dp))
                        )
                    }
                }
            }
        }

        // RIGHT ERGONOMIC COMBAT CONTROLS
        if (hud.phase == "GROUND" && !hud.matchEnded) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 8.dp, bottom = 6.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    // Row 1: Tactical consumables (Gelo + Medkit + Grenade)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(contentAlignment = Alignment.TopEnd, modifier = Modifier.testTag("deploy_gloo_button")) {
                            CombatIconCircle(
                                icon = Icons.Filled.AcUnit,
                                desc = "Lançar parede de gelo",
                                active = hud.glooWalls > 0,
                                accent = if (hud.glooWalls > 0) CyberCyan else TextSecondary,
                                onClick = onDeployGloo
                            )
                            Surface(shape = CircleShape, color = if (hud.glooWalls > 0) CyberCyan else SlateElevated) {
                                Text(
                                    "${hud.glooWalls}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp, fontWeight = FontWeight.Black),
                                    color = ObsidianDeep,
                                    modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                                )
                            }
                        }
                        Box(contentAlignment = Alignment.TopEnd) {
                            CombatIconCircle(
                                icon = Icons.Filled.MedicalServices,
                                desc = "Usar kit médico",
                                active = hud.healing,
                                accent = if (hud.medkits > 0) EmeraldReady else TextSecondary,
                                onClick = onUseMedkit
                            )
                            Surface(shape = CircleShape, color = if (hud.medkits > 0) EmeraldReady else SlateElevated) {
                                Text(
                                    "${hud.medkits}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp, fontWeight = FontWeight.Black),
                                    color = ObsidianDeep,
                                    modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                                )
                            }
                        }
                        Box(contentAlignment = Alignment.TopEnd) {
                            CombatIconCircle(
                                icon = Icons.Filled.LocalFireDepartment,
                                desc = "Lançar granada",
                                active = false,
                                accent = if (hud.grenades > 0) MoltenOrange else TextSecondary,
                                onClick = onThrowGrenade
                            )
                            Surface(shape = CircleShape, color = if (hud.grenades > 0) MoltenOrange else SlateElevated) {
                                Text(
                                    "${hud.grenades}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp, fontWeight = FontWeight.Black),
                                    color = ObsidianDeep,
                                    modifier = Modifier.padding(horizontal = 4.dp, vertical = 1.dp)
                                )
                            }
                        }
                    }
                    // Row 2: Movement & ADS
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CombatIconCircle(
                            icon = Icons.Filled.Shield,
                            desc = "Agachar",
                            active = hud.crouching,
                            accent = CyberCyan,
                            onClick = onToggleCrouch
                        )
                        CombatIconCircle(
                            icon = Icons.Filled.ArrowUpward,
                            desc = "Pular",
                            active = false,
                            accent = TextPrimary,
                            onClick = onJump
                        )
                        CombatIconCircle(
                            icon = Icons.Filled.CenterFocusStrong,
                            desc = "Mira ADS",
                            active = hud.aiming,
                            accent = AmberGold,
                            onClick = onToggleAim
                        )
                    }
                    // Row 3: Reload + Big Fire Trigger
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CombatIconCircle(
                            icon = Icons.Filled.Refresh,
                            desc = "Recarregar",
                            active = hud.reloading,
                            accent = SolarYellow,
                            onClick = onReload
                        )
                        // Big hold-to-fire trigger
                        Box(
                            modifier = Modifier
                                .size(82.dp)
                                .clip(CircleShape)
                                .background(
                                    Brush.radialGradient(listOf(MoltenOrange, Color(0xFFB91C1C)))
                                )
                                .pointerInput(Unit) {
                                    detectTapGestures(
                                        onPress = {
                                            onFireChanged(true)
                                            tryAwaitRelease()
                                            onFireChanged(false)
                                        }
                                    )
                                }
                                .testTag("fire_button"),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(
                                    Icons.Filled.Whatshot,
                                    contentDescription = "Atirar",
                                    tint = ObsidianDeep,
                                    modifier = Modifier.size(32.dp)
                                )
                                Text(
                                    "FOGO",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = FontWeight.Black,
                                        fontSize = 10.sp
                                    ),
                                    color = ObsidianDeep
                                )
                            }
                        }
                    }
                }
            }
        }

        // MATCH ENDED OVERLAY
        if (hud.matchEnded) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xB8070A11)),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = GlassPanel,
                    border = BorderStroke(1.5.dp, if (hud.victory) AmberGold else CrimsonAlert)
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 32.dp, vertical = 24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = if (hud.victory) "VITÓRIA! BOOYAH!" else "ELIMINADO",
                            style = MaterialTheme.typography.displayLarge,
                            color = if (hud.victory) AmberGold else CrimsonAlert
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "Eliminações: ${hud.kills}  •  Acertos: ${hud.hits}",
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )
                        Spacer(Modifier.height(16.dp))
                        Button(
                            onClick = onLeave,
                            colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Text("VOLTAR AO LOBBY", style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TacticalMiniMap(hud: HudState, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier.size(86.dp),
        shape = RoundedCornerShape(10.dp),
        color = Color(0xBB070A11),
        border = BorderStroke(1.dp, if (hud.inZone) CyberCyan.copy(alpha = 0.65f) else CrimsonAlert)
    ) {
        Canvas(modifier = Modifier.fillMaxSize().padding(4.dp)) {
            val w = size.width
            val h = size.height
            val cx = w / 2f
            val cy = h / 2f
            val scale = w / 340f

            // Subtle radar crosshairs, range rings & connected district roads
            drawCircle(Color(0x2822D3EE), radius = w * 0.44f, center = Offset(cx, cy), style = Stroke(1f))
            drawCircle(Color(0x2022D3EE), radius = w * 0.24f, center = Offset(cx, cy), style = Stroke(1f))
            drawLine(Color(0x22FFFFFF), Offset(cx, 0f), Offset(cx, h), strokeWidth = 1f)
            drawLine(Color(0x22FFFFFF), Offset(0f, cy), Offset(w, cy), strokeWidth = 1f)

            // Highway lines matching world.js roads across Base Solaris (0,0), Solstice Mill (0,-86), Arena Solaris (-86,20), Mirante Villa (72,-46), Porto Apex (72,42) & Píer Sul (0,82)
            val roadColor = Color(0x55CBD5E1)
            drawLine(roadColor, Offset(cx, cy - 10f * scale), Offset(cx, cy - 64f * scale), strokeWidth = 1.4f)
            drawLine(roadColor, Offset(cx + 12f * scale, cy + 6f * scale), Offset(cx + 62f * scale, cy + 36f * scale), strokeWidth = 1.4f)
            drawLine(roadColor, Offset(cx + 14f * scale, cy - 10f * scale), Offset(cx + 58f * scale, cy - 36f * scale), strokeWidth = 1.4f)
            drawLine(roadColor, Offset(cx, cy + 12f * scale), Offset(cx, cy + 74f * scale), strokeWidth = 1.4f)
            drawLine(roadColor, Offset(cx - 14f * scale, cy + 4f * scale), Offset(cx - 56f * scale, cy + 16f * scale), strokeWidth = 1.4f)
            drawLine(roadColor, Offset(cx + 72f * scale, cy - 26f * scale), Offset(cx + 72f * scale, cy + 24f * scale), strokeWidth = 1.1f)
            drawLine(roadColor, Offset(cx + 26f * scale, cy - 78f * scale), Offset(cx + 56f * scale, cy - 54f * scale), strokeWidth = 1.1f)

            // District compound footprint dots
            val poiColor = Color(0xAA94A3B8)
            drawCircle(poiColor, radius = 2.6f, center = Offset(cx, cy)) // Base Solaris
            drawCircle(poiColor, radius = 3.5f, center = Offset(cx, cy - 86f * scale)) // Solstice Mill
            drawCircle(poiColor, radius = 4.0f, center = Offset(cx - 86f * scale, cy + 20f * scale)) // Arena Solaris
            drawCircle(poiColor, radius = 2.6f, center = Offset(cx + 72f * scale, cy - 46f * scale)) // Mirante Villa
            drawCircle(poiColor, radius = 2.8f, center = Offset(cx + 72f * scale, cy + 42f * scale)) // Porto Apex
            drawCircle(poiColor, radius = 2.1f, center = Offset(cx, cy + 82f * scale)) // Píer Sul

            // Safe zone circle
            val zx = cx + hud.zoneCenterX * scale
            val zy = cy + hud.zoneCenterZ * scale
            drawCircle(
                color = if (hud.inZone) CyberCyan.copy(alpha = 0.7f) else CrimsonAlert,
                radius = (hud.zoneRadius * scale).coerceAtLeast(4f),
                center = Offset(zx, zy),
                style = Stroke(width = 2f)
            )

            // Airdrop golden diamond beacon on minimap
            if (hud.airdropActive) {
                val ax = (cx + hud.airdropX * scale).coerceIn(5f, w - 5f)
                val ay = (cy + hud.airdropZ * scale).coerceIn(5f, h - 5f)
                val diamond = Path().apply {
                    moveTo(ax, ay - 5f)
                    lineTo(ax + 5f, ay)
                    lineTo(ax, ay + 5f)
                    lineTo(ax - 5f, ay)
                    close()
                }
                drawPath(diamond, color = SolarYellow)
            }

            // Enemy blips
            hud.radarBlips.forEach { b ->
                val bx = (cx + b.x * scale).coerceIn(4f, w - 4f)
                val by = (cy + b.z * scale).coerceIn(4f, h - 4f)
                drawCircle(
                    color = if (b.firing) CrimsonAlert else MoltenOrange,
                    radius = if (b.firing) 4.2f else 2.8f,
                    center = Offset(bx, by)
                )
            }

            // Player FOV cone + arrow
            val px = (cx + hud.playerX * scale).coerceIn(5f, w - 5f)
            val py = (cy + hud.playerZ * scale).coerceIn(5f, h - 5f)
            val angle = hud.playerYaw
            val fx = -sin(angle)
            val fz = -cos(angle)
            val rx = cos(angle)
            val rz = -sin(angle)
            val fov = Path().apply {
                moveTo(px, py)
                lineTo(px + fx * 18f + rx * 10f, py + fz * 18f + rz * 10f)
                lineTo(px + fx * 18f - rx * 10f, py + fz * 18f - rz * 10f)
                close()
            }
            drawPath(fov, color = EmeraldReady.copy(alpha = 0.22f))
            val arrow = Path().apply {
                moveTo(px + fx * 6f, py + fz * 6f)
                lineTo(px - fx * 4f + rx * 4f, py - fz * 4f + rz * 4f)
                lineTo(px - fx * 4f - rx * 4f, py - fz * 4f - rz * 4f)
                close()
            }
            drawPath(arrow, color = EmeraldReady)
        }
        Box(modifier = Modifier.fillMaxSize()) {
            Text(
                "N",
                style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp, fontWeight = FontWeight.Black),
                color = AmberGold,
                modifier = Modifier.align(Alignment.TopCenter).padding(top = 1.dp)
            )
        }
    }
}

@Composable
private fun HudPill(text: String, color: Color) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = GlassPanel,
        border = BorderStroke(1.dp, color.copy(alpha = 0.55f))
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
            color = color,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
        )
    }
}

@Composable
private fun CombatIconCircle(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    desc: String,
    active: Boolean,
    accent: Color,
    onClick: () -> Unit
) {
    Surface(
        shape = CircleShape,
        color = if (active) accent else GlassPanel,
        border = BorderStroke(1.5.dp, if (active) Color.White else accent.copy(alpha = 0.7f)),
        modifier = Modifier
            .size(50.dp)
            .clickable(onClick = onClick)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = desc,
                tint = if (active) ObsidianDeep else accent,
                modifier = Modifier.size(22.dp)
            )
        }
    }
}

@Composable
private fun CrosshairReticle(tight: Boolean, modifier: Modifier = Modifier) {
    val gap = if (tight) 6f else 14f
    val len = if (tight) 10f else 13f
    Canvas(modifier = modifier.size(56.dp)) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val col = if (tight) Color(0xFFFACC15) else Color(0xFFF8FAFC)
        drawLine(col, Offset(cx - gap - len, cy), Offset(cx - gap, cy), strokeWidth = 3f)
        drawLine(col, Offset(cx + gap, cy), Offset(cx + gap + len, cy), strokeWidth = 3f)
        drawLine(col, Offset(cx, cy - gap - len), Offset(cx, cy - gap), strokeWidth = 3f)
        drawLine(col, Offset(cx, cy + gap), Offset(cx, cy + gap + len), strokeWidth = 3f)
        drawCircle(col, radius = 2.5f, center = Offset(cx, cy))
    }
}

@Composable
private fun VirtualJoystick(
    onMove: (Float, Float) -> Unit,
    modifier: Modifier = Modifier
) {
    var knob by remember { mutableStateOf(Offset.Zero) }
    val maxR = 88f

    Box(
        modifier = modifier
            .size(124.dp)
            .pointerInput(Unit) {
                detectDragGestures(
                    onDragStart = { offset ->
                        val c = Offset(size.width / 2f, size.height / 2f)
                        val d = offset - c
                        val dist = hypot(d.x, d.y)
                        val clamped = if (dist > maxR) d * (maxR / dist) else d
                        knob = clamped
                        onMove(clamped.x / maxR, clamped.y / maxR)
                    },
                    onDrag = { change, _ ->
                        change.consume()
                        val c = Offset(size.width / 2f, size.height / 2f)
                        val d = change.position - c
                        val dist = hypot(d.x, d.y)
                        val clamped = if (dist > maxR) d * (maxR / dist) else d
                        knob = clamped
                        onMove(clamped.x / maxR, clamped.y / maxR)
                    },
                    onDragEnd = {
                        knob = Offset.Zero
                        onMove(0f, 0f)
                    },
                    onDragCancel = {
                        knob = Offset.Zero
                        onMove(0f, 0f)
                    }
                )
            }
            .testTag("virtual_joystick")
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val c = Offset(size.width / 2f, size.height / 2f)
            drawCircle(Color(0x550B0F19), radius = maxR + 10f, center = c)
            drawCircle(Color(0x6622D3EE), radius = maxR + 10f, center = c, style = Stroke(width = 3f))
            drawCircle(Color(0xCCF59E0B), radius = 34f, center = c + knob)
            drawCircle(Color(0xFF070A11), radius = 14f, center = c + knob)
        }
    }
}
