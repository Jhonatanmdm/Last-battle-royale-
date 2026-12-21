package com.example.ui

import android.annotation.SuppressLint
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.example.data.RoomPlayer
import org.json.JSONArray
import org.json.JSONObject

class GameEngineController {
    private var webView: WebView? = null
    private var pageReady = false
    private val pendingScripts = mutableListOf<String>()

    fun attach(view: WebView) {
        webView = view
    }

    fun markReady() {
        pageReady = true
        val copy = pendingScripts.toList()
        pendingScripts.clear()
        copy.forEach { eval(it) }
    }

    fun detach() {
        webView = null
        pageReady = false
        pendingScripts.clear()
    }

    private fun eval(js: String) {
        val wv = webView ?: return
        if (!pageReady) {
            pendingScripts.add(js)
            return
        }
        wv.post { wv.evaluateJavascript(js, null) }
    }

    fun setLobbyState(
        charId: String,
        weaponId: String,
        skinId: String,
        subMode: String,
        volume: Float,
        muted: Boolean,
        sensitivity: Float
    ) {
        val c = JSONObject.quote(charId)
        val w = JSONObject.quote(weaponId)
        val s = JSONObject.quote(skinId)
        val m = JSONObject.quote(subMode)
        eval("window.LBR && window.LBR.setLobbyState($c,$w,$s,$m,$volume,$muted,$sensitivity);")
    }

    fun enterMatch(
        uid: String,
        training: Boolean,
        charId: String,
        weaponId: String,
        skinId: String,
        planeAngleDeg: Double,
        zoneCenterX: Double,
        zoneCenterZ: Double,
        zoneRadius: Double,
        sensitivity: Float
    ) {
        val cfg = JSONObject().apply {
            put("uid", uid)
            put("training", training)
            put("characterId", charId)
            put("weaponId", weaponId)
            put("weaponSkinId", skinId)
            put("planeAngleDeg", planeAngleDeg)
            put("zoneCenterX", zoneCenterX)
            put("zoneCenterZ", zoneCenterZ)
            put("zoneRadius", zoneRadius)
            put("sensitivity", sensitivity.toDouble())
        }
        eval("window.LBR && window.LBR.enterMatch($cfg);")
    }

    fun enterLobby() = eval("window.LBR && window.LBR.enterLobby();")
    fun setJoystick(jx: Float, jy: Float) = eval("window.LBR && window.LBR.setJoystick($jx,$jy);")
    fun setFiring(active: Boolean) = eval("window.LBR && window.LBR.setFiring($active);")
    fun toggleAim() = eval("window.LBR && window.LBR.toggleAim();")
    fun toggleCrouch() = eval("window.LBR && window.LBR.toggleCrouch();")
    fun jump() = eval("window.LBR && window.LBR.jump();")
    fun reload() = eval("window.LBR && window.LBR.reload();")
    fun eject() = eval("window.LBR && window.LBR.eject();")
    fun playUiClick() = eval("window.LBR && window.LBR.playUiClick();")
    fun setAudio(vol: Float, muted: Boolean) = eval("window.LBR && window.LBR.setAudio($vol,$muted);")

    fun syncRemotePlayers(players: List<RoomPlayer>) {
        val arr = JSONArray()
        players.forEach { p ->
            arr.put(
                JSONObject().apply {
                    put("playerId", p.playerId)
                    put("displayName", p.displayName)
                    put("characterId", p.characterId)
                    put("weaponId", p.weaponId)
                    put("weaponSkinId", p.weaponSkinId)
                    put("phase", p.phase)
                    put("posX", p.posX)
                    put("posY", p.posY)
                    put("posZ", p.posZ)
                    put("yaw", p.yaw)
                    put("hp", p.hp)
                    put("fireSeq", p.fireSeq)
                }
            )
        }
        val quoted = JSONObject.quote(arr.toString())
        eval("window.LBR && window.LBR.syncRemotePlayers($quoted);")
    }
}

private class JsBridge(
    private val onHudUpdate: (HudState) -> Unit,
    private val onLocalTransform: (String, Double, Double, Double, Double, Int, Int, Int, Boolean) -> Unit,
    private val onRemoteHit: (String, Int) -> Unit,
    private val onMatchEnded: (Boolean, Int) -> Unit
) {
    @JavascriptInterface
    fun onHudUpdate(jsonStr: String) {
        try {
            val j = JSONObject(jsonStr)
            onHudUpdate(
                HudState(
                    hp = j.optInt("hp", 100),
                    shield = j.optInt("shield", 50),
                    ammo = j.optInt("ammo", 30),
                    magSize = j.optInt("magSize", 30),
                    reserveAmmo = j.optInt("reserveAmmo", 120),
                    reloading = j.optBoolean("reloading", false),
                    phase = j.optString("phase", "PLANE"),
                    zoneDistance = j.optInt("zoneDistance", 0),
                    zoneRadius = j.optInt("zoneRadius", 150),
                    inZone = j.optBoolean("inZone", true),
                    kills = j.optInt("kills", 0),
                    hits = j.optInt("hits", 0),
                    aliveTargets = j.optInt("aliveTargets", 0),
                    matchTimerSec = j.optInt("matchTimerSec", 0),
                    muted = j.optBoolean("muted", false),
                    aiming = j.optBoolean("aiming", false),
                    crouching = j.optBoolean("crouching", false),
                    matchEnded = j.optBoolean("matchEnded", false),
                    victory = j.optBoolean("victory", false)
                )
            )
        } catch (_: Exception) {}
    }

    @JavascriptInterface
    fun onLocalTransform(
        phase: String,
        x: Double,
        y: Double,
        z: Double,
        yaw: Double,
        hp: Int,
        ammo: Int,
        kills: Int,
        fired: Boolean
    ) {
        onLocalTransform(phase, x, y, z, yaw, hp, ammo, kills, fired)
    }

    @JavascriptInterface
    fun onRemoteHit(targetUid: String, damage: Int) {
        onRemoteHit(targetUid, damage)
    }

    @JavascriptInterface
    fun onMatchEnded(won: Boolean, kills: Int) {
        onMatchEnded(won, kills)
    }
}

private fun mimeTypeForPath(path: String): String = when {
    path.endsWith(".html") -> "text/html"
    path.endsWith(".js") || path.endsWith(".mjs") -> "application/javascript"
    path.endsWith(".css") -> "text/css"
    path.endsWith(".json") -> "application/json"
    path.endsWith(".glb") -> "model/gltf-binary"
    path.endsWith(".gltf") -> "model/gltf+json"
    path.endsWith(".png") -> "image/png"
    path.endsWith(".jpg") || path.endsWith(".jpeg") -> "image/jpeg"
    path.endsWith(".svg") -> "image/svg+xml"
    else -> "application/octet-stream"
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ThreeGameWebView(
    controller: GameEngineController,
    onHudUpdate: (HudState) -> Unit,
    onLocalTransform: (String, Double, Double, Double, Double, Int, Int, Int, Boolean) -> Unit,
    onRemoteHit: (String, Int) -> Unit,
    onMatchEnded: (Boolean, Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val bridge = remember {
        JsBridge(onHudUpdate, onLocalTransform, onRemoteHit, onMatchEnded)
    }

    DisposableEffect(controller) {
        onDispose { controller.detach() }
    }

    AndroidView(
        modifier = modifier,
        factory = { context ->
            WebView(context).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                setBackgroundColor(android.graphics.Color.parseColor("#070A11"))
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    allowFileAccess = false
                    allowContentAccess = false
                    mediaPlaybackRequiresUserGesture = false
                    cacheMode = WebSettings.LOAD_DEFAULT
                    useWideViewPort = true
                    loadWithOverviewMode = true
                }
                webChromeClient = WebChromeClient()
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView,
                        request: WebResourceRequest
                    ): WebResourceResponse? {
                        val url = request.url
                        if (url.host == "appassets.androidplatform.net") {
                            val relPath = (url.path ?: "").removePrefix("/").removePrefix("assets/")
                            if (relPath.isNotEmpty() && !relPath.contains("..")) {
                                return try {
                                    val stream = context.assets.open(relPath)
                                    val headers = mapOf(
                                        "Access-Control-Allow-Origin" to "https://appassets.androidplatform.net",
                                        "Cache-Control" to "no-store"
                                    )
                                    WebResourceResponse(
                                        mimeTypeForPath(relPath),
                                        "UTF-8",
                                        200,
                                        "OK",
                                        headers,
                                        stream
                                    )
                                } catch (_: Exception) {
                                    null
                                }
                            }
                        }
                        return super.shouldInterceptRequest(view, request)
                    }

                    override fun onPageFinished(view: WebView?, url: String?) {
                        super.onPageFinished(view, url)
                        controller.markReady()
                    }
                }
                addJavascriptInterface(bridge, "AndroidBridge")
                controller.attach(this)
                loadUrl("https://appassets.androidplatform.net/assets/index.html")
            }
        }
    )
}
