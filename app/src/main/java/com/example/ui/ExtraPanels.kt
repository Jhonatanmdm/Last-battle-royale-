package com.example.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.Mail
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.data.UserProfile
import com.example.ui.theme.BorderSubtle
import com.example.ui.theme.CyberCyan
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.EmeraldReady
import com.example.ui.theme.HudDarkGlass
import com.example.ui.theme.HudStartYellow
import com.example.ui.theme.HudStrokeBlue
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SlateElevated
import com.example.ui.theme.SunsetGold
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
private fun AccentDrawerFrame(
    title: String,
    subtitle: String,
    onClose: () -> Unit,
    widthDp: Int = 365,
    bgResId: Int = R.drawable.img_lobby_bg,
    content: @Composable () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .padding(top = 56.dp, bottom = 56.dp, end = 14.dp)
    ) {
        Surface(
            modifier = Modifier
                .align(Alignment.CenterEnd)
                .width(widthDp.dp)
                .fillMaxHeight(),
            shape = RoundedCornerShape(12.dp),
            color = HudDarkGlass,
            border = BorderStroke(1.5.dp, HudStrokeBlue)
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
                                listOf(Color(0xDA060E20), Color(0xEC071228))
                            )
                        )
                )
                Column(modifier = Modifier.fillMaxSize()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(
                                Brush.horizontalGradient(
                                    listOf(Color(0xE80B1E42), Color(0xD80A1324))
                                )
                            )
                            .padding(start = 14.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = title,
                                style = MaterialTheme.typography.headlineMedium.copy(fontStyle = FontStyle.Italic),
                                color = SunsetGold
                            )
                            Text(
                                text = subtitle,
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                        }
                        IconButton(onClick = onClose, modifier = Modifier.testTag("close_extra_panel")) {
                            Icon(Icons.Filled.Close, contentDescription = "Fechar", tint = TextPrimary)
                        }
                    }
                    Box(modifier = Modifier.fillMaxSize().padding(12.dp)) {
                        content()
                    }
                }
            }
        }
    }
}

@Composable
fun EventsPanel(
    onOpenModeSelect: () -> Unit,
    onStartTraining: () -> Unit,
    onClose: () -> Unit
) {
    AccentDrawerFrame("EVENTOS", "Temporada 1 • Ilha Solaris", onClose, bgResId = R.drawable.img_event_summer) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = SlateElevated,
                    border = BorderStroke(1.5.dp, ElectricBlue)
                ) {
                    Column {
                        Box(modifier = Modifier.fillMaxWidth().height(112.dp)) {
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
                                            listOf(Color.Transparent, Color(0xCC061126))
                                        )
                                    )
                            )
                            Column(
                                modifier = Modifier
                                    .align(Alignment.CenterEnd)
                                    .padding(12.dp),
                                horizontalAlignment = Alignment.End
                            ) {
                                Text(
                                    text = "EVENTO DE VERÃO",
                                    style = MaterialTheme.typography.titleMedium.copy(
                                        fontWeight = FontWeight.Black,
                                        fontStyle = FontStyle.Italic
                                    ),
                                    color = TextPrimary
                                )
                                Text(
                                    text = "ILHA SOLARIS",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = HudStartYellow
                                )
                            }
                        }
                        Column(modifier = Modifier.padding(10.dp)) {
                            Text(
                                text = "Complete partidas na Ilha Solaris, acumule eliminações e suba de nível nesta temporada.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = TextSecondary
                            )
                            Spacer(Modifier.height(8.dp))
                            Button(
                                onClick = onOpenModeSelect,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = HudStartYellow,
                                    contentColor = ObsidianDeep
                                ),
                                modifier = Modifier.fillMaxWidth().height(48.dp)
                            ) {
                                Text(
                                    "ESCOLHER MODO",
                                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Black)
                                )
                            }
                        }
                    }
                }
            }
            item {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = SlateElevated,
                    border = BorderStroke(1.dp, BorderSubtle)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("OPERAÇÃO ILHA SOLARIS", style = MaterialTheme.typography.titleMedium, color = CyberCyan)
                            Text(
                                "Salte do avião e conquiste ouro e XP na arena.",
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        Button(
                            onClick = onStartTraining,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = ElectricBlue,
                                contentColor = TextPrimary
                            ),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Text("JOGAR", style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun MissionsPanel(
    profile: UserProfile,
    countdownText: String,
    canClaimDaily: Boolean,
    onClaimDaily: () -> Unit,
    onStartTraining: () -> Unit,
    onClose: () -> Unit
) {
    val matches = profile.matchesPlayed.toInt()
    val elims = profile.eliminations.toInt()
    val wins = profile.wins.toInt()

    AccentDrawerFrame("MISSÕES DIÁRIAS", "Recompensas e progresso real", onClose, bgResId = R.drawable.img_daily_crate) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = Color(0xCC0D234A),
                    border = BorderStroke(1.dp, ElectricBlue)
                ) {
                    Column(modifier = Modifier.fillMaxWidth().padding(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.img_daily_crate),
                                contentDescription = "Caixa do desafio diário",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(56.dp).clip(RoundedCornerShape(8.dp))
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    "DESAFIO DIÁRIO",
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Black),
                                    color = TextPrimary
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Filled.Schedule, null, tint = SunsetGold, modifier = Modifier.size(14.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Renova em $countdownText", style = MaterialTheme.typography.labelSmall, color = SunsetGold)
                                }
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                        Button(
                            onClick = onClaimDaily,
                            enabled = canClaimDaily,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = HudStartYellow,
                                contentColor = ObsidianDeep,
                                disabledContainerColor = EmeraldReady.copy(alpha = 0.25f),
                                disabledContentColor = TextPrimary
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("claim_daily_reward_button")
                        ) {
                            if (canClaimDaily) {
                                Icon(Icons.Filled.MonetizationOn, null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    "RESGATAR +300 OURO",
                                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Black)
                                )
                            } else {
                                Icon(Icons.Filled.CheckCircle, null, tint = EmeraldReady, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("RESGATADO HOJE", style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
            }
            item {
                MissionProgressRow("Jogue 3 partidas", matches, 3, "Progresso da Temporada")
            }
            item {
                MissionProgressRow("Consiga 5 eliminações", elims, 5, "Progresso Ranqueado")
            }
            item {
                MissionProgressRow("Conquiste 1 vitória", wins, 1, "Emblema Solaris")
            }
            item {
                Button(
                    onClick = onStartTraining,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = ElectricBlue,
                        contentColor = TextPrimary
                    ),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text(
                        "JOGAR NA ILHA SOLARIS",
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Black)
                    )
                }
            }
        }
    }
}

@Composable
private fun MissionProgressRow(title: String, current: Int, goal: Int, reward: String) {
    val done = current >= goal
    val progress = (current.toFloat() / goal.toFloat()).coerceIn(0f, 1f)
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = SlateElevated,
        border = BorderStroke(1.dp, if (done) EmeraldReady else BorderSubtle)
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                if (done) {
                    Icon(Icons.Filled.CheckCircle, "Concluída", tint = EmeraldReady, modifier = Modifier.size(20.dp))
                } else {
                    Text("${current.coerceAtMost(goal)}/$goal", style = MaterialTheme.typography.labelLarge, color = SunsetGold)
                }
            }
            Spacer(Modifier.height(4.dp))
            LinearProgressIndicator(
                progress = { progress },
                color = if (done) EmeraldReady else ElectricBlue,
                trackColor = Color(0x33FFFFFF),
                modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp))
            )
            Spacer(Modifier.height(4.dp))
            Text(reward, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
        }
    }
}

@Composable
fun MailPanel(
    isGuest: Boolean = false,
    onLinkGoogle: () -> Unit = {},
    onClose: () -> Unit
) {
    AccentDrawerFrame("CORREIO", "Avisos oficiais do jogo", onClose) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (isGuest) {
                item {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = Color(0xCC2B1D06),
                        border = BorderStroke(1.dp, SunsetGold)
                    ) {
                        Column(modifier = Modifier.fillMaxWidth().padding(12.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.CloudUpload, null, tint = SunsetGold, modifier = Modifier.size(20.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("Proteja sua conta", style = MaterialTheme.typography.titleMedium, color = SunsetGold)
                            }
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "Você está jogando como convidado. Entre com Google para não perder skins, moedas e progresso.",
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 12.sp),
                                color = TextSecondary
                            )
                            Spacer(Modifier.height(8.dp))
                            Button(
                                onClick = onLinkGoogle,
                                colors = ButtonDefaults.buttonColors(containerColor = HudStartYellow, contentColor = ObsidianDeep),
                                modifier = Modifier.fillMaxWidth().height(48.dp)
                            ) {
                                Text("ENTRAR COM GOOGLE", style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Black))
                            }
                        }
                    }
                }
            }
            item {
                MailItemCard(
                    title = "Bem-vindo à Temporada 1",
                    body = "Explore a Ilha Solaris, personalize seu arsenal 3D e suba de nível jogando todos os dias."
                )
            }
            item {
                MailItemCard(
                    title = "Recompensa Diária Liberada",
                    body = "Abra o menu Missões para resgatar +300 ouro e +250 XP diariamente."
                )
            }
        }
    }
}

@Composable
private fun MailItemCard(title: String, body: String) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = SlateElevated,
        border = BorderStroke(1.dp, BorderSubtle)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(12.dp),
            verticalAlignment = Alignment.Top
        ) {
            Icon(Icons.Filled.Mail, null, tint = SunsetGold, modifier = Modifier.size(22.dp))
            Spacer(Modifier.width(10.dp))
            Column {
                Text(title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                Spacer(Modifier.height(2.dp))
                Text(body, style = MaterialTheme.typography.labelSmall.copy(fontSize = 12.sp), color = TextSecondary)
            }
        }
    }
}
