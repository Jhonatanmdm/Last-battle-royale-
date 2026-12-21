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
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.CenterFocusStrong
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.FlightTakeoff
import androidx.compose.material.icons.filled.Groups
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
import androidx.compose.ui.graphics.drawscope.Stroke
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
import kotlin.math.hypot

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
                                text = "Código: ${room?.roomCode ?: "..."}  •  Mapa: ${room?.mapName ?: "Ilha Solaris"}  •  ${players.size}/${room?.maxPlayers ?: 8} jogadores reais",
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
                                            text = "Buscando jogadores reais online...",
                                            style = MaterialTheme.typography.titleMedium,
                                            color = CyberCyan
                                        )
                                        Text(
                                            text = "Não inserimos bots falsos na partida online. Compartilhe o código ${room?.roomCode ?: ""} com amigos ou teste o mapa agora no Treino 3D Local.",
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

            // Right: Other open real rooms + solo training shortcut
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
                        Text("SALAS ABERTAS REAIS", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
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
                        Text("EXPLORAR ILHA (TREINO SOLO)", style = MaterialTheme.typography.labelLarge)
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
    onJump: () -> Unit,
    onReload: () -> Unit,
    onEject: () -> Unit,
    onToggleMute: () -> Unit,
    onLeave: () -> Unit
) {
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
        }

        // TOP BAR (Status badges + leave)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                HudPill(if (isTraining) "TREINO SOLO" else "ONLINE", if (isTraining) CyberCyan else EmeraldReady)
                HudPill(if (isTraining) "ALVOS: ${hud.aliveTargets}" else "VIVOS: ${hud.aliveTargets}", AmberGold)
                HudPill("ELIMS: ${hud.kills}", MoltenOrange)
                HudPill("ZONA: ${hud.zoneRadius}m", if (hud.inZone) CyberCyan else CrimsonAlert)
                val mins = hud.matchTimerSec / 60
                val secs = hud.matchTimerSec % 60
                HudPill("%02d:%02d".format(mins, secs), TextPrimary)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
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
                    .padding(top = 48.dp),
                shape = RoundedCornerShape(6.dp),
                color = GlassPanel,
                border = BorderStroke(1.dp, BorderCyan)
            ) {
                Text(
                    text = "PARAQUEDAS ABERTO • Use o joystick para direcionar o pouso",
                    style = MaterialTheme.typography.labelSmall,
                    color = CyberCyan,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                )
            }
        }

        // LEFT VIRTUAL JOYSTICK (for dropping & ground movement)
        if ((hud.phase == "GROUND" || hud.phase == "DROPPING") && !hud.matchEnded) {
            VirtualJoystick(
                onMove = onJoystick,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(start = 12.dp, bottom = 10.dp)
            )
        }

        // BOTTOM-CENTER: HP, Shield & Ammo
        if (hud.phase == "GROUND" && !hud.matchEnded) {
            Surface(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .width(230.dp),
                shape = RoundedCornerShape(10.dp),
                color = GlassPanel,
                border = BorderStroke(1.dp, BorderSubtle)
            ) {
                Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(weaponName, style = MaterialTheme.typography.labelSmall, color = AmberGold)
                        Text(
                            text = if (hud.reloading) "RECARREGANDO..." else "${hud.ammo} / ${hud.reserveAmmo}",
                            style = MaterialTheme.typography.labelLarge,
                            color = if (hud.ammo <= 5) CrimsonAlert else TextPrimary
                        )
                    }
                    Spacer(Modifier.height(4.dp))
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

        // RIGHT ERGONOMIC COMBAT CONTROLS
        if (hud.phase == "GROUND" && !hud.matchEnded) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 10.dp, bottom = 8.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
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
                                .size(78.dp)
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
                                    modifier = Modifier.size(30.dp)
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
                            text = if (hud.victory) "VITÓRIA!" else "ELIMINADO",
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
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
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
