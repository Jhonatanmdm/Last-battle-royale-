package com.example.ui

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.ui.theme.CyberCyan
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.HudDarkGlass
import com.example.ui.theme.HudStartAmber
import com.example.ui.theme.HudStartYellow
import com.example.ui.theme.HudStrokeBlue
import com.example.ui.theme.ObsidianDeep
import com.example.ui.theme.SunsetGold
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlinx.coroutines.delay

@Composable
fun LoadingEntryScreen(
    onFinished: () -> Unit
) {
    var targetProgress by remember { mutableFloatStateOf(0.08f) }
    var statusText by remember { mutableStateOf("Inicializando motor 3D...") }
    var tipText by remember { mutableStateOf("Dica: arraste no lobby para inspecionar seu operador em 360°.") }

    val animatedProgress by animateFloatAsState(
        targetValue = targetProgress,
        animationSpec = tween(durationMillis = 380, easing = FastOutSlowInEasing),
        label = "loading_progress"
    )

    val infiniteTransition = rememberInfiniteTransition(label = "loading_hero_fx")
    val heroScale by infiniteTransition.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.06f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 6500, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "ken_burns_scale"
    )
    val shimmerOffset by infiniteTransition.animateFloat(
        initialValue = -0.35f,
        targetValue = 1.35f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1600, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "bar_shimmer"
    )

    val emberPhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 5200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "ember_drift"
    )

    LaunchedEffect(Unit) {
        delay(280L)
        targetProgress = 0.34f
        statusText = "Carregando Ilha Solaris..."
        delay(420L)
        targetProgress = 0.62f
        statusText = "Preparando personagens, armas e mapa..."
        tipText = "Dica: atire nos barris vermelhos para explodir inimigos próximos."
        delay(460L)
        targetProgress = 0.88f
        statusText = "Sincronizando física e áudio tático..."
        delay(380L)
        targetProgress = 1.0f
        statusText = "Pronto para o combate!"
        delay(320L)
        onFinished()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianDeep)
            .testTag("loading_entry_screen")
    ) {
        // Full-bleed Battle Royale key art matching the game's island, plane, crates & explosive barrels
        Image(
            painter = painterResource(id = R.drawable.img_entry_keyart),
            contentDescription = "Arte oficial Last Battle Royale na Ilha Solaris",
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    scaleX = heroScale
                    scaleY = heroScale
                }
        )

        // Atmospheric top & bottom vignette so logo and progress bar stay razor-sharp
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colorStops = arrayOf(
                            0.0f to Color(0x88050A14),
                            0.24f to Color.Transparent,
                            0.56f to Color(0x28050A14),
                            0.84f to Color(0xCC050A14),
                            1.0f to Color(0xF0040812)
                        )
                    )
                )
        )

        // Subtle drifting golden sunset embers
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            for (i in 0 until 18) {
                val seedX = ((i * 73 + 19) % 100) / 100f
                val seedY = ((i * 41 + 7) % 100) / 100f
                val px = ((seedX + emberPhase * 0.08f * (if (i % 2 == 0) 1f else -0.6f)) + 1f) % 1f * w
                val py = ((seedY - emberPhase * (0.45f + (i % 3) * 0.14f)) + 1f) % 1f * h
                val r = 1.6f + (i % 3) * 1.1f
                drawCircle(
                    color = if (i % 3 == 0) Color(0xBBFEE032) else Color(0x99F97316),
                    radius = r,
                    center = Offset(px, py)
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing)
                .padding(horizontal = 28.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top bar: Season tag + Version badge
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = HudDarkGlass,
                    border = BorderStroke(1.dp, SunsetGold.copy(alpha = 0.7f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.ic_lbr_logo),
                            contentDescription = "Emblema do jogo",
                            modifier = Modifier
                                .size(22.dp)
                                .clip(RoundedCornerShape(4.dp))
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "TEMPORADA 1  •  ILHA SOLARIS",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = FontWeight.Black,
                                letterSpacing = 1.1.sp
                            ),
                            color = SunsetGold
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = HudDarkGlass,
                    border = BorderStroke(1.dp, HudStrokeBlue)
                ) {
                    Text(
                        text = "v1.0 • LIVE 3D",
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                        color = CyberCyan,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }
            }

            // Bottom area: Brand emblem + crisp slanted loading bar
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "LAST BATTLE ROYALE",
                    style = MaterialTheme.typography.displayLarge.copy(
                        fontSize = 38.sp,
                        fontWeight = FontWeight.Black,
                        fontStyle = FontStyle.Italic,
                        letterSpacing = 2.2.sp,
                        brush = Brush.verticalGradient(listOf(Color.White, Color(0xFFFFE082), SunsetGold))
                    )
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = tipText,
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextSecondary
                )
                Spacer(Modifier.height(12.dp))

                // Status row
                Row(
                    modifier = Modifier.fillMaxWidth(0.76f),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = statusText.uppercase(),
                        style = MaterialTheme.typography.labelLarge.copy(
                            letterSpacing = 1.1.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        color = SunsetGold
                    )
                    Text(
                        text = "${(animatedProgress * 100).toInt()}%",
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontWeight = FontWeight.ExtraBold
                        ),
                        color = TextPrimary
                    )
                }

                Spacer(Modifier.height(6.dp))

                // Custom slanted AAA progress bar with animated gleam
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth(0.76f)
                        .height(12.dp)
                ) {
                    val w = size.width
                    val h = size.height
                    val skew = 8f

                    val trackPath = Path().apply {
                        moveTo(skew, 0f)
                        lineTo(w, 0f)
                        lineTo(w - skew, h)
                        lineTo(0f, h)
                        close()
                    }
                    drawPath(trackPath, color = Color(0xBB0A1426))

                    val fillW = (w * animatedProgress).coerceIn(0f, w)
                    if (fillW > skew + 2f) {
                        val fillPath = Path().apply {
                            moveTo(skew, 0f)
                            lineTo(fillW, 0f)
                            lineTo((fillW - skew).coerceAtLeast(0f), h)
                            lineTo(0f, h)
                            close()
                        }
                        drawPath(
                            path = fillPath,
                            brush = Brush.horizontalGradient(
                                listOf(ElectricBlue, CyberCyan, HudStartAmber, HudStartYellow)
                            )
                        )
                        val gleamX = w * shimmerOffset
                        if (gleamX in 0f..fillW) {
                            drawLine(
                                color = Color(0x99FFFFFF),
                                start = Offset(gleamX, 0f),
                                end = Offset(gleamX - skew * 1.4f, h),
                                strokeWidth = 10f
                            )
                        }
                    }

                    // Crisp glowing edge frame
                    drawPath(
                        path = trackPath,
                        color = Color(0x8838BDF8),
                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.6f)
                    )
                }
            }
        }
    }
}
