package com.example.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Assignment
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Checkroom
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Face
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Mail
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.VolumeOff
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.data.GameModeOption
import com.example.data.UserProfile
import com.example.ui.theme.BorderSubtle
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CyberCyan
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.EmeraldReady
import com.example.ui.theme.HudDarkGlass
import com.example.ui.theme.HudDarkRow
import com.example.ui.theme.HudStartAmber
import com.example.ui.theme.HudStartYellow
import com.example.ui.theme.HudStrokeBlue
import com.example.ui.theme.MoltenOrange
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SunsetGold
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.delay
import java.util.Calendar
import java.util.TimeZone

@Composable
fun rememberUtcDailyCountdown(): String {
    var remainingSec by remember { mutableLongStateOf(secondsUntilUtcMidnight()) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(1000L)
            remainingSec = secondsUntilUtcMidnight()
        }
    }
    val h = remainingSec / 3600
    val m = (remainingSec % 3600) / 60
    val s = remainingSec % 60
    return "%02d:%02d:%02d".format(h, m, s)
}

private fun secondsUntilUtcMidnight(): Long {
    val now = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
    val elapsed = now.get(Calendar.HOUR_OF_DAY) * 3600L +
        now.get(Calendar.MINUTE) * 60L +
        now.get(Calendar.SECOND)
    return (86400L - elapsed).coerceAtLeast(0L)
}

@Composable
fun LobbyChromeOverlay(
    profile: UserProfile,
    currentScreen: AppScreen,
    selectedMode: GameModeOption,
    openRoomsCount: Int,
    onlinePlayersCount: Int,
    muted: Boolean,
    isGuest: Boolean = false,
    onLinkGoogle: () -> Unit = {},
    onNavigate: (AppScreen) -> Unit,
    onToggleMute: () -> Unit,
    onSignOut: () -> Unit,
    onStartPlay: () -> Unit
) {
    val dailyCountdown = rememberUtcDailyCountdown()

    Box(
        modifier = Modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(horizontal = 10.dp, vertical = 6.dp)
    ) {
        // 1. TOP BAR: Profile + XP bar | Coins + Diamonds + | Friends Mail Settings Signal Logout
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                // Player Profile Header Card
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = HudDarkGlass,
                    border = BorderStroke(1.dp, Color(0x55FFFFFF)),
                    modifier = Modifier
                        .clickable { onNavigate(AppScreen.INVENTORY) }
                        .testTag("profile_header_card")
                ) {
                    Row(
                        modifier = Modifier.padding(end = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .background(
                                    Brush.verticalGradient(listOf(Color(0xFF475569), Color(0xFF1E293B)))
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.ic_lbr_logo),
                                contentDescription = "Avatar do jogador",
                                modifier = Modifier.fillMaxSize(),
                                contentScale = ContentScale.Crop
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        Column(modifier = Modifier.width(110.dp)) {
                            Text(
                                text = profile.displayName,
                                style = MaterialTheme.typography.titleMedium.copy(
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold
                                ),
                                color = TextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "Nv. ${profile.level}",
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 11.sp),
                                color = TextSecondary
                            )
                            Spacer(Modifier.height(2.dp))
                            val xpFrac = ((profile.xp % 1000L) / 1000f).coerceIn(0.15f, 1f)
                            LinearProgressIndicator(
                                progress = { xpFrac },
                                color = SunsetGold,
                                trackColor = Color(0x55FFFFFF),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(4.dp)
                                    .clip(RoundedCornerShape(2.dp))
                            )
                        }
                    }
                }

                Spacer(Modifier.width(8.dp))

                // Unified Coins + Diamonds bar
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = HudDarkGlass,
                    border = BorderStroke(1.dp, Color(0x44FFFFFF))
                ) {
                    Row(
                        modifier = Modifier.padding(start = 10.dp, end = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            Icons.Filled.MonetizationOn,
                            contentDescription = "Ouro",
                            tint = SunsetGold,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        Text(
                            text = profile.coins.toString(),
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = TextPrimary
                        )
                        Spacer(Modifier.width(14.dp))
                        Icon(
                            Icons.Filled.Diamond,
                            contentDescription = "Diamantes",
                            tint = CyberCyan,
                            modifier = Modifier.size(17.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        Text(
                            text = profile.gems.toString(),
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = TextPrimary
                        )
                        Spacer(Modifier.width(4.dp))
                        IconButton(
                            onClick = { onNavigate(AppScreen.SHOP) },
                            modifier = Modifier.testTag("top_add_currency_button")
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(22.dp)
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(Color(0x44FFFFFF)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Filled.Add, contentDescription = "Abrir loja", tint = TextPrimary, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }

            // Top-Right Utility Icons Cluster
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = HudDarkGlass,
                border = BorderStroke(1.dp, Color(0x44FFFFFF))
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = { onNavigate(AppScreen.FRIENDS) }, modifier = Modifier.testTag("top_friends_button")) {
                        Icon(Icons.Filled.Group, contentDescription = "Amigos", tint = TextPrimary, modifier = Modifier.size(20.dp))
                    }
                    IconButton(onClick = { onNavigate(AppScreen.MAIL) }, modifier = Modifier.testTag("top_mail_button")) {
                        Icon(Icons.Filled.Mail, contentDescription = "Correio", tint = TextPrimary, modifier = Modifier.size(20.dp))
                    }
                    IconButton(onClick = { onNavigate(AppScreen.SETTINGS) }, modifier = Modifier.testTag("settings_button")) {
                        Icon(
                            Icons.Filled.Settings,
                            contentDescription = "Configurações",
                            tint = if (currentScreen == AppScreen.SETTINGS) SunsetGold else TextPrimary,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    IconButton(onClick = onToggleMute, modifier = Modifier.testTag("mute_button")) {
                        Icon(
                            if (muted) Icons.Filled.VolumeOff else Icons.Filled.VolumeUp,
                            contentDescription = if (muted) "Ativar som" else "Silenciar",
                            tint = if (muted) MoltenOrange else EmeraldReady,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                    if (isGuest) {
                        IconButton(onClick = onLinkGoogle, modifier = Modifier.testTag("link_google_top_button")) {
                            Icon(Icons.Filled.CloudUpload, contentDescription = "Entrar com Google para salvar conta", tint = HudStartYellow, modifier = Modifier.size(20.dp))
                        }
                    } else {
                        IconButton(onClick = onSignOut, modifier = Modifier.testTag("signout_button")) {
                            Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = "Sair da conta", tint = TextSecondary, modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }

        // 2. LEFT COLUMN: Summer Event Banner + Full Menu Rail
        Column(
            modifier = Modifier
                .align(Alignment.CenterStart)
                .padding(top = 48.dp, bottom = 50.dp)
                .width(172.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            // Event Banner Card (vibrant generated artwork!)
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = HudDarkGlass,
                border = BorderStroke(1.5.dp, ElectricBlue),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(64.dp)
                    .clickable { onNavigate(AppScreen.EVENTS) }
                    .testTag("event_banner_card")
            ) {
                Box(modifier = Modifier.fillMaxSize()) {
                    Image(
                        painter = painterResource(id = R.drawable.img_event_summer),
                        contentDescription = "Evento de Verão",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.horizontalGradient(
                                    listOf(Color(0x1106122B), Color(0xBB06122B))
                                )
                            )
                    )
                    Column(
                        modifier = Modifier
                            .align(Alignment.CenterEnd)
                            .padding(end = 8.dp),
                        horizontalAlignment = Alignment.End
                    ) {
                        Text(
                            text = "EVENTO",
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Black,
                                fontStyle = FontStyle.Italic
                            ),
                            color = TextPrimary
                        )
                        Text(
                            text = "DE VERÃO",
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Black,
                                fontStyle = FontStyle.Italic
                            ),
                            color = TextPrimary
                        )
                        Text(
                            text = "PARTICIPE JÁ!",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            color = HudStartYellow
                        )
                    }
                }
            }

            Spacer(Modifier.height(2.dp))

            // Vertical Navigation Stack matching the reference
            MenuRailRow("LOJA", Icons.Filled.ShoppingCart, currentScreen == AppScreen.SHOP, highlightGold = true, tag = "nav_shop") {
                onNavigate(if (currentScreen == AppScreen.SHOP) AppScreen.LOBBY else AppScreen.SHOP)
            }
            MenuRailRow("ARSENAL", Icons.Filled.SportsEsports, currentScreen == AppScreen.ARSENAL, tag = "nav_arsenal") {
                onNavigate(if (currentScreen == AppScreen.ARSENAL) AppScreen.LOBBY else AppScreen.ARSENAL)
            }
            MenuRailRow("PERSONAGENS", Icons.Filled.Face, currentScreen == AppScreen.CHARACTERS, tag = "nav_characters") {
                onNavigate(if (currentScreen == AppScreen.CHARACTERS) AppScreen.LOBBY else AppScreen.CHARACTERS)
            }
            MenuRailRow("COLEÇÃO", Icons.Filled.Checkroom, currentScreen == AppScreen.INVENTORY, tag = "nav_inventory") {
                onNavigate(if (currentScreen == AppScreen.INVENTORY) AppScreen.LOBBY else AppScreen.INVENTORY)
            }
            MenuRailRow("EVENTOS", Icons.Filled.CalendarMonth, currentScreen == AppScreen.EVENTS, badgeDot = true, tag = "nav_events") {
                onNavigate(if (currentScreen == AppScreen.EVENTS) AppScreen.LOBBY else AppScreen.EVENTS)
            }
            MenuRailRow("MISSÕES", Icons.Filled.Assignment, currentScreen == AppScreen.MISSIONS, tag = "nav_missions") {
                onNavigate(if (currentScreen == AppScreen.MISSIONS) AppScreen.LOBBY else AppScreen.MISSIONS)
            }
            MenuRailRow("AMIGOS", Icons.Filled.Group, currentScreen == AppScreen.FRIENDS, tag = "nav_friends") {
                onNavigate(if (currentScreen == AppScreen.FRIENDS) AppScreen.LOBBY else AppScreen.FRIENDS)
            }
            MenuRailRow("CORREIO", Icons.Filled.Mail, currentScreen == AppScreen.MAIL, tag = "nav_mail") {
                onNavigate(if (currentScreen == AppScreen.MAIL) AppScreen.LOBBY else AppScreen.MAIL)
            }
        }

        // 3. RIGHT COLUMN: Ranked Badge + Daily Challenge Crate + Mode Card + COMEÇAR (visible on Lobby only)
        if (currentScreen == AppScreen.LOBBY) {
            Column(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(top = 56.dp),
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // RANQUEADA Gold Crown Badge
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = HudDarkGlass,
                    border = BorderStroke(1.dp, SunsetGold.copy(alpha = 0.6f)),
                    modifier = Modifier
                        .width(114.dp)
                        .clickable { onNavigate(AppScreen.MODE_SELECT) }
                        .testTag("ranked_badge_card")
                ) {
                    Column(
                        modifier = Modifier.padding(vertical = 8.dp, horizontal = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            imageVector = Icons.Filled.EmojiEvents,
                            contentDescription = "Ranqueada",
                            tint = HudStartYellow,
                            modifier = Modifier.size(30.dp)
                        )
                        Text(
                            text = "RANQUEADA",
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontWeight = FontWeight.Black,
                                fontSize = 12.sp
                            ),
                            color = SunsetGold
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Schedule, null, tint = TextSecondary, modifier = Modifier.size(11.dp))
                            Spacer(Modifier.width(3.dp))
                            Text(
                                text = "Temporada 1",
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                color = TextSecondary
                            )
                        }
                    }
                }

                // DESAFIO DIÁRIO Blue Crate Card with live countdown!
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color(0xCC0A1C3E),
                    border = BorderStroke(1.5.dp, ElectricBlue),
                    modifier = Modifier
                        .width(164.dp)
                        .clickable { onNavigate(AppScreen.MISSIONS) }
                        .testTag("daily_challenge_card")
                ) {
                    Row(
                        modifier = Modifier.padding(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.img_daily_crate),
                            contentDescription = "Caixa Desafio Diário",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(50.dp)
                                .clip(RoundedCornerShape(6.dp))
                        )
                        Spacer(Modifier.width(8.dp))
                        Column {
                            Text(
                                text = "DESAFIO\nDIÁRIO",
                                style = MaterialTheme.typography.labelLarge.copy(
                                    fontWeight = FontWeight.Black,
                                    lineHeight = 14.sp
                                ),
                                color = TextPrimary
                            )
                            Spacer(Modifier.height(2.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.Schedule, null, tint = CyberCyan, modifier = Modifier.size(11.dp))
                                Spacer(Modifier.width(3.dp))
                                Text(
                                    text = dailyCountdown,
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = CyberCyan
                                )
                            }
                        }
                    }
                }

                // Real Server Telemetry chip OR gentle Guest Cloud-Save reminder (never fake online counts!)
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (isGuest) Color(0xCC2B1D06) else HudDarkGlass,
                    border = BorderStroke(1.dp, if (isGuest) SunsetGold else EmeraldReady.copy(alpha = 0.55f)),
                    modifier = if (isGuest) Modifier.clickable(onClick = onLinkGoogle).testTag("guest_save_chip") else Modifier
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            if (isGuest) Icons.Filled.CloudUpload else Icons.Filled.Wifi,
                            null,
                            tint = if (isGuest) SunsetGold else EmeraldReady,
                            modifier = Modifier.size(12.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = if (isGuest) "Convidado • Salvar" else "$openRoomsCount salas • $onlinePlayersCount online",
                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp, fontWeight = if (isGuest) FontWeight.Bold else FontWeight.Normal),
                            color = if (isGuest) SunsetGold else TextPrimary
                        )
                    }
                }
            }

            // Bottom-Right: Map Mode Card + Slanted Golden-Yellow COMEÇAR CTA
            Column(
                modifier = Modifier.align(Alignment.BottomEnd),
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = HudDarkGlass,
                    border = BorderStroke(1.dp, HudStrokeBlue),
                    modifier = Modifier
                        .width(232.dp)
                        .height(54.dp)
                        .clickable { onNavigate(AppScreen.MODE_SELECT) }
                        .testTag("mode_selector_button")
                ) {
                    Row(
                        modifier = Modifier.fillMaxSize(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.img_map_solaris),
                            contentDescription = "Mapa Ilha Solaris",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .width(78.dp)
                                .fillMaxHeight()
                        )
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .padding(horizontal = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = if (selectedMode.trainingOnly) "BR COM BOTS" else "BR ${selectedMode.label}",
                                    style = MaterialTheme.typography.labelLarge.copy(
                                        fontWeight = FontWeight.Black,
                                        fontSize = 13.sp
                                    ),
                                    color = if (selectedMode.trainingOnly) CyberCyan else SunsetGold,
                                    maxLines = 1
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Filled.LocationOn, null, tint = TextSecondary, modifier = Modifier.size(11.dp))
                                    Spacer(Modifier.width(2.dp))
                                    Text(
                                        text = selectedMode.mapName,
                                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                        color = TextSecondary,
                                        maxLines = 1
                                    )
                                }
                            }
                            Icon(Icons.Filled.Group, contentDescription = "Modo", tint = TextPrimary, modifier = Modifier.size(20.dp))
                        }
                    }
                }

                // Signature Slanted Yellow COMEÇAR CTA with diagonal hazard stripes
                SlantedStartButton(
                    label = "COMEÇAR",
                    onClick = onStartPlay
                )
            }
        }

        // 4. BOTTOM DOCK BAR: Quick Chat + COFRE | ARMAS | OPÇÃO RÁPIDA | LAB
        Row(
            modifier = Modifier
                .align(Alignment.BottomStart),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = HudDarkGlass,
                border = BorderStroke(1.dp, Color(0x44FFFFFF)),
                modifier = Modifier
                    .clickable { onNavigate(AppScreen.FRIENDS) }
                    .testTag("bottom_chat_button")
            ) {
                Box(
                    modifier = Modifier.size(48.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.AutoMirrored.Filled.Chat, contentDescription = "Jogadores e chat", tint = TextPrimary, modifier = Modifier.size(20.dp))
                }
            }

            Surface(
                shape = RoundedCornerShape(6.dp),
                color = HudDarkGlass,
                border = BorderStroke(1.dp, Color(0x44FFFFFF))
            ) {
                Row(
                    modifier = Modifier.height(48.dp).padding(horizontal = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    BottomDockAction("COFRE", Icons.Filled.Inventory2, currentScreen == AppScreen.INVENTORY, "dock_vault") {
                        onNavigate(AppScreen.INVENTORY)
                    }
                    DockDivider()
                    BottomDockAction("ARMAS", Icons.Filled.SportsEsports, currentScreen == AppScreen.ARSENAL, "dock_weapons") {
                        onNavigate(AppScreen.ARSENAL)
                    }
                    DockDivider()
                    BottomDockAction("EVENTOS", Icons.Filled.CalendarMonth, currentScreen == AppScreen.EVENTS, "dock_events") {
                        onNavigate(AppScreen.EVENTS)
                    }
                    DockDivider()
                    BottomDockAction("MISSÕES", Icons.Filled.Assignment, currentScreen == AppScreen.MISSIONS, "dock_missions") {
                        onNavigate(AppScreen.MISSIONS)
                    }
                }
            }
        }
    }
}

@Composable
private fun MenuRailRow(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    highlightGold: Boolean = false,
    badgeDot: Boolean = false,
    tag: String,
    onClick: () -> Unit
) {
    val bgBrush = when {
        selected -> Brush.horizontalGradient(listOf(ElectricBlue.copy(alpha = 0.85f), Color(0x880B1933)))
        highlightGold -> Brush.horizontalGradient(listOf(Color(0xD92B2108), HudDarkRow))
        else -> Brush.horizontalGradient(listOf(HudDarkGlass, Color(0x400A1426)))
    }
    Box(
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .fillMaxWidth()
            .height(34.dp)
            .clip(RoundedCornerShape(4.dp))
            .background(bgBrush)
            .clickable(onClick = onClick)
            .testTag(tag)
    ) {
        if (selected || highlightGold) {
            Box(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .width(3.dp)
                    .fillMaxHeight()
                    .background(if (selected) CyberCyan else HudStartYellow)
            )
        }
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (highlightGold || selected) HudStartYellow else TextPrimary,
                modifier = Modifier.size(18.dp)
            )
            Spacer(Modifier.width(9.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge.copy(
                    fontSize = 12.sp,
                    fontWeight = if (highlightGold || selected) FontWeight.Black else FontWeight.Bold
                ),
                color = if (highlightGold && !selected) HudStartYellow else TextPrimary,
                maxLines = 1
            )
        }
        if (badgeDot) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(top = 5.dp, end = 6.dp)
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(CrimsonAlert)
            )
        }
    }
}

@Composable
private fun BottomDockAction(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    tag: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxHeight()
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp)
            .testTag(tag),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (selected) SunsetGold else TextPrimary,
            modifier = Modifier.size(17.dp)
        )
        Spacer(Modifier.width(5.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge.copy(
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            ),
            color = if (selected) SunsetGold else TextPrimary,
            maxLines = 1
        )
    }
}

@Composable
private fun DockDivider() {
    Box(
        modifier = Modifier
            .width(1.dp)
            .height(20.dp)
            .background(BorderSubtle)
    )
}

@Composable
private fun SlantedStartButton(
    label: String,
    onClick: () -> Unit
) {
    val shimmerAnim = rememberInfiniteTransition(label = "start_shimmer")
    val shimmerX by shimmerAnim.animateFloat(
        initialValue = -0.35f,
        targetValue = 1.35f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_x"
    )
    Box(
        modifier = Modifier
            .width(206.dp)
            .height(54.dp)
            .clickable(onClick = onClick)
            .testTag("play_button"),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val slant = 18f

            // Main slanted golden body
            val bodyPath = Path().apply {
                moveTo(slant, 0f)
                lineTo(w, 0f)
                lineTo(w - slant * 0.6f, h)
                lineTo(0f, h)
                close()
            }
            drawPath(
                path = bodyPath,
                brush = Brush.verticalGradient(listOf(HudStartYellow, HudStartAmber))
            )

            // Signature diagonal dark caution stripes along the left edge
            for (i in 0 until 3) {
                val xOff = 8f + i * 14f
                drawLine(
                    color = Color(0xCC0D111A),
                    start = Offset(xOff + 8f, 0f),
                    end = Offset(xOff - 6f, h),
                    strokeWidth = 6f
                )
            }

            // Animated diagonal specular sweep
            val sx = w * shimmerX
            drawLine(
                color = Color(0x66FFFFFF),
                start = Offset(sx + 18f, 0f),
                end = Offset(sx - 18f, h),
                strokeWidth = 22f
            )

            // Crisp bright top highlight edge
            drawLine(
                color = Color(0xEEFFFFFF),
                start = Offset(slant + 2f, 2f),
                end = Offset(w - 2f, 2f),
                strokeWidth = 2.5f
            )
        }
        Text(
            text = label,
            style = MaterialTheme.typography.headlineMedium.copy(
                fontSize = 24.sp,
                fontWeight = FontWeight.Black,
                fontStyle = FontStyle.Italic,
                letterSpacing = 1.6.sp
            ),
            color = ObsidianDeep,
            modifier = Modifier.padding(start = 18.dp)
        )
    }
}
