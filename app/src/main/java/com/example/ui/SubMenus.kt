package com.example.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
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
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Radar
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.data.FriendEntry
import com.example.data.GameCatalog
import com.example.data.GameModeOption
import com.example.data.PublicPlayer
import com.example.data.ShopItemDef
import com.example.data.UserProfile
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
import com.example.ui.theme.PurpleEpic
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
private fun RightSideDrawerFrame(
    title: String,
    subtitle: String,
    onClose: () -> Unit,
    widthDp: Int = 340,
    bgResId: Int = R.drawable.img_lobby_bg,
    content: @Composable () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(top = 60.dp, bottom = 10.dp, end = 14.dp)
    ) {
        Surface(
            modifier = Modifier
                .align(Alignment.CenterEnd)
                .width(widthDp.dp)
                .fillMaxHeight(),
            shape = RoundedCornerShape(12.dp),
            color = GlassPanel,
            border = BorderStroke(1.5.dp, BorderAmber)
        ) {
            Box(modifier = Modifier.fillMaxSize()) {
                Image(
                    painter = painterResource(id = bgResId),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color(0xDA070E1E), Color(0xEC081224))
                            )
                        )
                )
                Column(modifier = Modifier.fillMaxSize()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(CarbonBase.copy(alpha = 0.88f))
                            .padding(start = 14.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = title,
                                style = MaterialTheme.typography.headlineMedium,
                                color = AmberGold
                            )
                            Text(
                                text = subtitle,
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                        }
                        IconButton(onClick = onClose, modifier = Modifier.testTag("close_panel_button")) {
                            Icon(Icons.Filled.Close, contentDescription = "Fechar", tint = TextPrimary)
                        }
                    }
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(12.dp)
                    ) {
                        content()
                    }
                }
            }
        }
    }
}

private fun parseHex(hex: String): Color = try {
    Color(android.graphics.Color.parseColor(hex))
} catch (_: Exception) {
    AmberGold
}

@Composable
fun ShopPanel(
    profile: UserProfile,
    onBuyOrEquip: (ShopItemDef) -> Unit,
    onClose: () -> Unit
) {
    RightSideDrawerFrame("LOJA TÁTICA", "Visuais de arma originais", onClose, 360, bgResId = R.drawable.img_loading_hero) {
        LazyColumn(
            verticalArrangement = Arrangement.spacedBy(8.dp),
            contentPadding = PaddingValues(bottom = 8.dp)
        ) {
            items(GameCatalog.shopItems, key = { it.id }) { item ->
                val owned = if (item.kind == "CHARACTER") {
                    item.targetId in profile.ownedCharacterIds
                } else {
                    item.targetId in profile.ownedSkinIds
                }
                val equipped = if (item.kind == "CHARACTER") {
                    item.targetId == profile.selectedCharacterId
                } else {
                    item.targetId == profile.selectedWeaponSkinId
                }
                val swatch = parseHex(item.swatchHex)

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = SlateElevated,
                    border = BorderStroke(1.dp, if (equipped) AmberGold else BorderSubtle)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(swatch)
                        )
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.name,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = "${item.rarity} • ${item.description}",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary,
                                maxLines = 1
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        Button(
                            onClick = { onBuyOrEquip(item) },
                            enabled = !equipped,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (owned) CyberCyan else AmberGold,
                                contentColor = ObsidianDeep,
                                disabledContainerColor = EmeraldReady.copy(alpha = 0.35f),
                                disabledContentColor = TextPrimary
                            ),
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                            modifier = Modifier.height(48.dp)
                        ) {
                            if (equipped) {
                                Text("EQUIP.", style = MaterialTheme.typography.labelSmall)
                            } else if (owned) {
                                Text("USAR", style = MaterialTheme.typography.labelLarge)
                            } else {
                                Icon(Icons.Filled.MonetizationOn, null, modifier = Modifier.size(14.dp))
                                Spacer(Modifier.width(3.dp))
                                Text("${item.priceCoins}", style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun CharactersPanel(
    profile: UserProfile,
    onEquip: (String) -> Unit,
    onGoShop: () -> Unit,
    onClose: () -> Unit
) {
    RightSideDrawerFrame("PERSONAGENS (${GameCatalog.characters.size})", "Toque para trocar no pedestal 3D", onClose, bgResId = R.drawable.img_loading_hero) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(GameCatalog.characters, key = { it.id }) { ch ->
                val equipped = ch.id == GameCatalog.characterById(profile.selectedCharacterId).id
                val accent = parseHex(ch.accentHex)
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = SlateElevated,
                    border = BorderStroke(1.5.dp, if (equipped) accent else BorderSubtle)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .background(accent.copy(alpha = 0.2f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = ch.name.take(1),
                                style = MaterialTheme.typography.headlineMedium,
                                color = accent
                            )
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(ch.name, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                            Text("${ch.role} • ${ch.rarity}", style = MaterialTheme.typography.labelSmall, color = accent)
                            Text(ch.perk, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                        Button(
                            onClick = { onEquip(ch.id) },
                            enabled = !equipped,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = accent,
                                contentColor = ObsidianDeep,
                                disabledContainerColor = accent.copy(alpha = 0.35f),
                                disabledContentColor = TextPrimary
                            ),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Text(if (equipped) "ATIVO" else "USAR", style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ArsenalPanel(
    profile: UserProfile,
    onEquipWeapon: (String) -> Unit,
    onClose: () -> Unit
) {
    RightSideDrawerFrame("ARSENAL 3D", "Gire sua arma 3D no centro", onClose, 355, bgResId = R.drawable.img_entry_keyart) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(GameCatalog.weapons, key = { it.id }) { w ->
                val equipped = w.id == profile.selectedWeaponId
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = SlateElevated,
                    border = BorderStroke(1.dp, if (equipped) CyberCyan else BorderSubtle),
                    modifier = Modifier.clickable { onEquipWeapon(w.id) }
                ) {
                    Column(modifier = Modifier.padding(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(w.name, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                Text(w.category, style = MaterialTheme.typography.labelSmall, color = CyberCyan)
                            }
                            if (equipped) {
                                Surface(color = CyberCyan, shape = RoundedCornerShape(4.dp)) {
                                    Text(
                                        "EQUIPADA",
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = ObsidianDeep,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }
                            } else {
                                OutlinedButton(
                                    onClick = { onEquipWeapon(w.id) },
                                    border = BorderStroke(1.dp, AmberGold),
                                    modifier = Modifier.height(48.dp)
                                ) {
                                    Text("EQUIPAR", color = AmberGold, style = MaterialTheme.typography.labelSmall)
                                }
                            }
                        }
                        Spacer(Modifier.height(6.dp))
                        StatBar("DANO", (w.damage / 70f).coerceIn(0.1f, 1f), MoltenOrange)
                        Spacer(Modifier.height(4.dp))
                        StatBar("ALCANCE", (w.range / 210f).coerceIn(0.1f, 1f), CyberCyan)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Pente: ${w.magSize}  •  Cadência: ${w.fireRateMs}ms  •  Recarga: ${w.reloadMs}ms",
                            style = MaterialTheme.typography.labelSmall,
                            color = TextSecondary
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun StatBar(label: String, progress: Float, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = TextSecondary,
            modifier = Modifier.width(62.dp)
        )
        LinearProgressIndicator(
            progress = { progress },
            color = color,
            trackColor = Color(0x33FFFFFF),
            modifier = Modifier
                .weight(1f)
                .height(6.dp)
                .clip(RoundedCornerShape(3.dp))
        )
    }
}

@Composable
fun InventoryPanel(
    profile: UserProfile,
    onEquipSkin: (String) -> Unit,
    onClose: () -> Unit
) {
    RightSideDrawerFrame("INVENTÁRIO", "Estatísticas e itens da conta", onClose) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    MiniStatCard("VITÓRIAS", "${profile.wins}", AmberGold, Modifier.weight(1f))
                    MiniStatCard("ELIMS", "${profile.eliminations}", MoltenOrange, Modifier.weight(1f))
                    MiniStatCard("PARTIDAS", "${profile.matchesPlayed}", CyberCyan, Modifier.weight(1f))
                }
            }
            item {
                Spacer(Modifier.height(4.dp))
                Text("VISUAIS DE ARMA", style = MaterialTheme.typography.labelLarge, color = TextSecondary)
            }
            items(profile.ownedSkinIds, key = { it }) { skinId ->
                val active = skinId == profile.selectedWeaponSkinId
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = SlateElevated,
                    border = BorderStroke(1.dp, if (active) AmberGold else BorderSubtle),
                    modifier = Modifier.clickable { onEquipSkin(skinId) }
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(24.dp)
                                .clip(CircleShape)
                                .background(parseHex(GameCatalog.skinHex(skinId)))
                        )
                        Spacer(Modifier.width(10.dp))
                        Text(
                            text = GameCatalog.skinName(skinId),
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary,
                            modifier = Modifier.weight(1f)
                        )
                        if (active) {
                            Icon(Icons.Filled.Check, "Equipado", tint = EmeraldReady)
                        }
                    }
                }
            }
            item {
                Spacer(Modifier.height(4.dp))
                Text("PERSONAGENS DISPONÍVEIS (${GameCatalog.characters.size})", style = MaterialTheme.typography.labelLarge, color = TextSecondary)
                Spacer(Modifier.height(4.dp))
                Text(
                    text = GameCatalog.characters.joinToString(" • ") { it.name },
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextPrimary
                )
            }
        }
    }
}

@Composable
private fun MiniStatCard(label: String, value: String, color: Color, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(8.dp),
        color = CarbonBase,
        border = BorderStroke(1.dp, color.copy(alpha = 0.45f))
    ) {
        Column(
            modifier = Modifier.padding(vertical = 8.dp, horizontal = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(value, style = MaterialTheme.typography.headlineMedium, color = color)
            Text(label, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
        }
    }
}

@Composable
fun FriendsPanel(
    friends: List<FriendEntry>,
    discoverablePlayers: List<PublicPlayer>,
    isGuest: Boolean = false,
    onLinkGoogle: () -> Unit = {},
    onAddFriend: (PublicPlayer) -> Unit,
    onRemoveFriend: (String) -> Unit,
    onClose: () -> Unit
) {
    val friendIds = remember(friends) { friends.map { it.friendUid }.toSet() }
    RightSideDrawerFrame("AMIGOS ONLINE", if (isGuest) "Entre com Google para social" else "Jogadores reais autenticados", onClose, 365) {
        if (isGuest) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = SlateElevated,
                border = BorderStroke(1.dp, AmberGold)
            ) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.CloudUpload, null, tint = AmberGold, modifier = Modifier.size(22.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("CONTA CONVIDADO", style = MaterialTheme.typography.titleMedium, color = AmberGold)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Você pode continuar jogando normalmente sem conta Google. Para adicionar amigos reais e salvar seu progresso na nuvem, entre com Google.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = onLinkGoogle,
                        colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Text("ENTRAR COM GOOGLE", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Black))
                    }
                }
            }
        } else LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Text("SEUS AMIGOS (${friends.size})", style = MaterialTheme.typography.labelLarge, color = AmberGold)
            }
            if (friends.isEmpty()) {
                item {
                    Text(
                        text = "Nenhum amigo salvo ainda. Adicione operadores reais abaixo.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                }
            } else {
                items(friends, key = { it.friendUid }) { f ->
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = SlateElevated,
                        border = BorderStroke(1.dp, BorderSubtle)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(f.displayName, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                Text(f.callsign, style = MaterialTheme.typography.labelSmall, color = CyberCyan)
                            }
                            IconButton(onClick = { onRemoveFriend(f.friendUid) }) {
                                Icon(Icons.Filled.Delete, contentDescription = "Remover amigo", tint = CrimsonAlert)
                            }
                        }
                    }
                }
            }

            item {
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Public, null, tint = CyberCyan, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("DESCOBRIR JOGADORES REAIS", style = MaterialTheme.typography.labelLarge, color = CyberCyan)
                }
            }
            if (discoverablePlayers.isEmpty()) {
                item {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = CarbonBase,
                        border = BorderStroke(1.dp, BorderSubtle)
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Text(
                                text = "Nenhum outro operador online neste momento.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = "Compartilhe o app com outro dispositivo para jogar juntos — não criamos contas falsas.",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                        }
                    }
                }
            } else {
                items(discoverablePlayers, key = { it.userId }) { p ->
                    val already = p.userId in friendIds
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = SlateElevated,
                        border = BorderStroke(1.dp, BorderSubtle)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(p.displayName, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                Text(
                                    "${p.callsign} • ${p.presence} • NV.${p.level}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = EmeraldReady
                                )
                            }
                            if (!already) {
                                IconButton(onClick = { onAddFriend(p) }) {
                                    Icon(Icons.Filled.PersonAdd, contentDescription = "Adicionar amigo", tint = AmberGold)
                                }
                            } else {
                                Icon(Icons.Filled.Check, contentDescription = "Já amigo", tint = EmeraldReady)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun SettingsPanel(
    profile: UserProfile,
    isGuest: Boolean = false,
    onLinkGoogle: () -> Unit = {},
    onSaveName: (String) -> Unit,
    onSaveSettings: (String, Float, Float, Boolean) -> Unit,
    onClose: () -> Unit
) {
    var nameInput by remember(profile.displayName) { mutableStateOf(profile.displayName) }
    var graphics by remember(profile.graphicsQuality) { mutableStateOf(profile.graphicsQuality) }
    var volume by remember(profile.masterVolume) { mutableFloatStateOf(profile.masterVolume.toFloat()) }
    var sens by remember(profile.sensitivity) { mutableFloatStateOf(profile.sensitivity.toFloat()) }
    var autoAim by remember(profile.autoAimEnabled) { mutableStateOf(profile.autoAimEnabled) }

    RightSideDrawerFrame("CONFIGURAÇÕES", "Áudio, câmera e gráficos", onClose, 360) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            if (isGuest) {
                item {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = Color(0xCC2B1D06),
                        border = BorderStroke(1.dp, AmberGold)
                    ) {
                        Column(modifier = Modifier.fillMaxWidth().padding(10.dp)) {
                            Text("SALVE SEU PROGRESSO", style = MaterialTheme.typography.labelLarge, color = AmberGold)
                            Text(
                                "Você está jogando sem Google. Vincule sua conta quando quiser para não perder skins, moedas e nível.",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                            Spacer(Modifier.height(6.dp))
                            Button(
                                onClick = onLinkGoogle,
                                colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                                modifier = Modifier.fillMaxWidth().height(48.dp)
                            ) {
                                Text("VINCULAR CONTA GOOGLE", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Black))
                            }
                        }
                    }
                }
            }
            item {
                OutlinedTextField(
                    value = nameInput,
                    onValueChange = { if (it.length <= 24) nameInput = it },
                    label = { Text("Codinome") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(6.dp))
                Button(
                    onClick = { onSaveName(nameInput) },
                    colors = ButtonDefaults.buttonColors(containerColor = CyberCyan, contentColor = ObsidianDeep),
                    modifier = Modifier.height(48.dp)
                ) {
                    Text("SALVAR CODINOME", style = MaterialTheme.typography.labelLarge)
                }
            }
            item {
                Text("QUALIDADE GRÁFICA 3D", style = MaterialTheme.typography.labelLarge, color = TextSecondary)
                Spacer(Modifier.height(4.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("LOW" to "BAIXO", "MEDIUM" to "MÉDIO", "HIGH" to "ALTO").forEach { (id, lbl) ->
                        val active = graphics == id
                        OutlinedButton(
                            onClick = { graphics = id },
                            border = BorderStroke(1.dp, if (active) AmberGold else BorderSubtle),
                            colors = ButtonDefaults.outlinedButtonColors(
                                containerColor = if (active) AmberGold.copy(alpha = 0.22f) else Color.Transparent
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                        ) {
                            Text(lbl, color = if (active) AmberGold else TextPrimary, style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
            item {
                Text("VOLUME GERAL: ${(volume * 100).toInt()}%", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
                Slider(
                    value = volume,
                    onValueChange = { volume = it },
                    colors = SliderDefaults.colors(thumbColor = AmberGold, activeTrackColor = AmberGold)
                )
                Text("SENSIBILIDADE DA MIRA: ${"%.2f".format(sens)}x", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
                Slider(
                    value = sens,
                    onValueChange = { sens = it },
                    valueRange = 0.4f..2.2f,
                    colors = SliderDefaults.colors(thumbColor = CyberCyan, activeTrackColor = CyberCyan)
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Assistência de Mira", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                    Switch(
                        checked = autoAim,
                        onCheckedChange = { autoAim = it },
                        colors = SwitchDefaults.colors(checkedTrackColor = AmberGold)
                    )
                }
                Spacer(Modifier.height(6.dp))
                Button(
                    onClick = { onSaveSettings(graphics, volume, sens, autoAim) },
                    colors = ButtonDefaults.buttonColors(containerColor = AmberGold, contentColor = ObsidianDeep),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("save_settings_button")
                ) {
                    Text("SALVAR CONFIGURAÇÕES", style = MaterialTheme.typography.labelLarge)
                }
            }
        }
    }
}

@Composable
fun ModeSelectPanel(
    selected: GameModeOption,
    onSelect: (GameModeOption) -> Unit,
    onClose: () -> Unit
) {
    RightSideDrawerFrame("MODOS DE JOGO", "Online real ou treino 3D solo", onClose, 370, bgResId = R.drawable.img_map_solaris) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(GameModeOption.entries, key = { it.id }) { m ->
                val active = m == selected
                val borderCol = when {
                    active && m.trainingOnly -> CyberCyan
                    active -> AmberGold
                    else -> BorderSubtle
                }
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = if (active) SlateElevated else CarbonBase,
                    border = BorderStroke(1.5.dp, borderCol),
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelect(m) }
                        .testTag("mode_option_${m.id.lowercase()}")
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = if (m.trainingOnly) Icons.Filled.Radar else Icons.Filled.Public,
                            contentDescription = null,
                            tint = if (m.trainingOnly) CyberCyan else AmberGold,
                            modifier = Modifier.size(26.dp)
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(m.label, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                            Text(m.shortDesc, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                        }
                        Surface(
                            shape = RoundedCornerShape(4.dp),
                            color = if (m.trainingOnly) CyberCyan.copy(alpha = 0.2f) else PurpleEpic.copy(alpha = 0.2f)
                        ) {
                            Text(
                                text = if (m.trainingOnly) "SOLO" else "MAX ${m.maxPlayers}",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (m.trainingOnly) CyberCyan else AmberGold,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 3.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}
