package com.example.ui

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Backpack
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.VolumeOff
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.GameCatalog
import com.example.data.GameModeOption
import com.example.data.UserProfile
import com.example.ui.theme.AmberGold
import com.example.ui.theme.BorderAmber
import com.example.ui.theme.BorderCyan
import com.example.ui.theme.BorderSubtle
import com.example.ui.theme.CarbonBase
import com.example.ui.theme.CyberCyan
import com.example.ui.theme.EmeraldReady
import com.example.ui.theme.GlassPanel
import com.example.ui.theme.MoltenOrange
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
fun LobbyChromeOverlay(
    profile: UserProfile,
    currentScreen: AppScreen,
    selectedMode: GameModeOption,
    openRoomsCount: Int,
    onlinePlayersCount: Int,
    muted: Boolean,
    onNavigate: (AppScreen) -> Unit,
    onToggleMute: () -> Unit,
    onSignOut: () -> Unit,
    onStartPlay: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        // 1. TOP BAR (Operator card + currencies + quick actions)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Operator Profile Card
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = GlassPanel,
                border = BorderStroke(1.dp, BorderAmber),
                modifier = Modifier
                    .clickable { onNavigate(AppScreen.INVENTORY) }
                    .testTag("profile_header_card")
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(listOf(AmberGold, MoltenOrange))),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = profile.displayName.take(1).uppercase(),
                            style = MaterialTheme.typography.headlineMedium,
                            color = ObsidianDeep
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    Column {
                        Text(
                            text = profile.displayName,
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "NV.${profile.level}  •  ${profile.callsign}",
                                style = MaterialTheme.typography.labelSmall,
                                color = CyberCyan
                            )
                        }
                    }
                }
            }

            // Right currencies + utility buttons
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                CurrencyBadge(Icons.Filled.MonetizationOn, profile.coins.toString(), AmberGold)
                CurrencyBadge(Icons.Filled.Diamond, profile.gems.toString(), CyberCyan)

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = GlassPanel,
                    border = BorderStroke(1.dp, BorderSubtle)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(
                            onClick = onToggleMute,
                            modifier = Modifier.testTag("mute_button")
                        ) {
                            Icon(
                                imageVector = if (muted) Icons.Filled.VolumeOff else Icons.Filled.VolumeUp,
                                contentDescription = if (muted) "Ativar som" else "Silenciar",
                                tint = if (muted) MoltenOrange else TextPrimary,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        IconButton(
                            onClick = { onNavigate(AppScreen.SETTINGS) },
                            modifier = Modifier.testTag("settings_button")
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Settings,
                                contentDescription = "Configurações",
                                tint = if (currentScreen == AppScreen.SETTINGS) AmberGold else TextPrimary,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        IconButton(
                            onClick = onSignOut,
                            modifier = Modifier.testTag("signout_button")
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.Logout,
                                contentDescription = "Sair da conta",
                                tint = TextSecondary,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
            }
        }

        // 2. LEFT VERTICAL NAVIGATION DOCK (Free Fire-inspired clean rail)
        Column(
            modifier = Modifier
                .align(Alignment.CenterStart)
                .padding(top = 48.dp, bottom = 8.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            NavDockItem(
                label = "LOJA",
                icon = Icons.Filled.Storefront,
                selected = currentScreen == AppScreen.SHOP,
                tag = "nav_shop",
                onClick = { onNavigate(if (currentScreen == AppScreen.SHOP) AppScreen.LOBBY else AppScreen.SHOP) }
            )
            NavDockItem(
                label = "PERSONAGENS",
                icon = Icons.Filled.Person,
                selected = currentScreen == AppScreen.CHARACTERS,
                tag = "nav_characters",
                onClick = { onNavigate(if (currentScreen == AppScreen.CHARACTERS) AppScreen.LOBBY else AppScreen.CHARACTERS) }
            )
            NavDockItem(
                label = "ARSENAL",
                icon = Icons.Filled.SportsEsports,
                selected = currentScreen == AppScreen.ARSENAL,
                tag = "nav_arsenal",
                onClick = { onNavigate(if (currentScreen == AppScreen.ARSENAL) AppScreen.LOBBY else AppScreen.ARSENAL) }
            )
            NavDockItem(
                label = "INVENTÁRIO",
                icon = Icons.Filled.Backpack,
                selected = currentScreen == AppScreen.INVENTORY,
                tag = "nav_inventory",
                onClick = { onNavigate(if (currentScreen == AppScreen.INVENTORY) AppScreen.LOBBY else AppScreen.INVENTORY) }
            )
            NavDockItem(
                label = "AMIGOS",
                icon = Icons.Filled.Group,
                selected = currentScreen == AppScreen.FRIENDS,
                tag = "nav_friends",
                onClick = { onNavigate(if (currentScreen == AppScreen.FRIENDS) AppScreen.LOBBY else AppScreen.FRIENDS) }
            )
        }

        // 3. BOTTOM CENTER subtle hint (when purely in Lobby)
        if (currentScreen == AppScreen.LOBBY) {
            val equippedChar = GameCatalog.characterById(profile.selectedCharacterId)
            val equippedWeapon = GameCatalog.weaponById(profile.selectedWeaponId)
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = Color(0x990B0F19),
                    border = BorderStroke(1.dp, BorderSubtle)
                ) {
                    Text(
                        text = "${equippedChar.name}  •  ${equippedWeapon.name}  •  Arraste para girar 3D",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                    )
                }
            }
        }

        // 4. BOTTOM-RIGHT PLAY & MODE LAUNCH DOCK (visible on Lobby only so submenus get clean space)
        if (currentScreen == AppScreen.LOBBY) {
            Column(
                modifier = Modifier.align(Alignment.BottomEnd),
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                // Real server telemetry badge (never fake counts!)
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = GlassPanel,
                    border = BorderStroke(1.dp, BorderCyan.copy(alpha = 0.55f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Wifi,
                            contentDescription = "Status online",
                            tint = EmeraldReady,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "$openRoomsCount salas ativas  •  $onlinePlayersCount jogadores",
                            style = MaterialTheme.typography.labelSmall,
                            color = TextPrimary
                        )
                    }
                }

                // Mode selector button
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = GlassPanel,
                    border = BorderStroke(1.dp, if (selectedMode.trainingOnly) BorderCyan else BorderSubtle),
                    modifier = Modifier
                        .width(204.dp)
                        .height(48.dp)
                        .clickable { onNavigate(AppScreen.MODE_SELECT) }
                        .testTag("mode_selector_button")
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(horizontal = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text(
                                text = selectedMode.label,
                                style = MaterialTheme.typography.labelLarge.copy(fontSize = 14.sp),
                                color = if (selectedMode.trainingOnly) CyberCyan else TextPrimary
                            )
                            Text(
                                text = selectedMode.mapName,
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                        }
                        Icon(
                            imageVector = Icons.Filled.KeyboardArrowUp,
                            contentDescription = "Escolher modo",
                            tint = AmberGold
                        )
                    }
                }

                // Iconic primary JOGAR CTA
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = Color.Transparent,
                    border = BorderStroke(1.5.dp, Color(0xFFFDE68A)),
                    modifier = Modifier
                        .width(204.dp)
                        .height(54.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Brush.horizontalGradient(listOf(AmberGold, MoltenOrange)))
                        .clickable { onStartPlay() }
                        .testTag("play_button")
                ) {
                    Row(
                        modifier = Modifier.fillMaxSize(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Icon(
                            imageVector = Icons.Filled.PlayArrow,
                            contentDescription = null,
                            tint = ObsidianDeep,
                            modifier = Modifier.size(28.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = if (selectedMode.trainingOnly) "TREINAR 3D" else "COMEÇAR",
                            style = MaterialTheme.typography.headlineMedium.copy(
                                fontWeight = FontWeight.Black,
                                letterSpacing = 1.6.sp
                            ),
                            color = ObsidianDeep
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CurrencyBadge(icon: ImageVector, value: String, tint: Color) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = GlassPanel,
        border = BorderStroke(1.dp, tint.copy(alpha = 0.45f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(16.dp))
            Spacer(Modifier.width(5.dp))
            Text(text = value, style = MaterialTheme.typography.labelLarge, color = TextPrimary)
        }
    }
}

@Composable
private fun NavDockItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    tag: String,
    onClick: () -> Unit
) {
    val bg = if (selected) Brush.horizontalGradient(listOf(AmberGold.copy(alpha = 0.92f), MoltenOrange.copy(alpha = 0.85f)))
    else Brush.horizontalGradient(listOf(GlassPanel, CarbonBase.copy(alpha = 0.72f)))

    Surface(
        shape = RoundedCornerShape(8.dp),
        color = Color.Transparent,
        border = BorderStroke(1.dp, if (selected) Color(0xFFFDE68A) else BorderSubtle),
        modifier = Modifier
            .width(138.dp)
            .height(48.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(bg)
            .clickable(onClick = onClick)
            .testTag(tag)
    ) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (selected) ObsidianDeep else AmberGold,
                modifier = Modifier.size(19.dp)
            )
            Spacer(Modifier.width(8.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.sp),
                color = if (selected) ObsidianDeep else TextPrimary
            )
        }
    }
}
