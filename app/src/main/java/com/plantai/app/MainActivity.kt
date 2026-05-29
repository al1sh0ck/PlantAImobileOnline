package com.plantai.app

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.webkit.*
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.plantai.app.databinding.ActivityMainBinding
import java.io.File
import java.text.SimpleDateFormat
import java.util.*

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var cameraImageUri: Uri? = null

    // ── Launchers ────────────────────────────────────────────
    private val filePickerLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uri = if (result.resultCode == Activity.RESULT_OK) result.data?.data else null
        filePathCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        filePathCallback = null
    }

    private val cameraLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uri = if (result.resultCode == Activity.RESULT_OK) cameraImageUri else null
        filePathCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        filePathCallback = null
        cameraImageUri = null
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { perms ->
        if (perms.values.all { it }) showFilePicker()
        else {
            Toast.makeText(this, "Permission needed to upload images", Toast.LENGTH_LONG).show()
            filePathCallback?.onReceiveValue(null)
            filePathCallback = null
        }
    }

    // ── onCreate ─────────────────────────────────────────────
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setupWebView()

        binding.swipeRefresh.apply {
            setColorSchemeColors(ContextCompat.getColor(this@MainActivity, R.color.green_mid))
            setOnRefreshListener { binding.webView.reload() }
        }
        binding.webView.setOnScrollChangeListener { _, _, scrollY, _, _ ->
            binding.swipeRefresh.isEnabled = scrollY == 0
        }

        // Load HTML from assets — JS will call the Ngrok API_URL defined in app.js
        binding.webView.loadUrl("file:///android_asset/index.html")
    }

    // ── WebView ───────────────────────────────────────────────
    private fun setupWebView() {
        val wv = binding.webView
        wv.settings.apply {
            javaScriptEnabled     = true
            domStorageEnabled     = true          // for localStorage (JWT tokens)
            allowFileAccess       = true
            allowContentAccess    = true
            loadWithOverviewMode  = true
            useWideViewPort       = true
            setSupportZoom(false)
            builtInZoomControls   = false
            mixedContentMode      = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            // Allow file:// pages to make XHR to https:// (Ngrok)
            allowFileAccessFromFileURLs      = true
            allowUniversalAccessFromFileURLs = true
        }

        WebView.setWebContentsDebuggingEnabled(true)

        wv.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                binding.swipeRefresh.isRefreshing = false
            }
        }

        wv.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                requestPermissionsAndPick()
                return true
            }
            override fun onConsoleMessage(msg: ConsoleMessage?): Boolean {
                android.util.Log.d("PlantAI_JS", msg?.message() ?: "")
                return true
            }
        }
    }

    // ── File Picker ───────────────────────────────────────────
    private fun requestPermissionsAndPick() {
        val needed = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED)
                needed.add(Manifest.permission.READ_MEDIA_IMAGES)
        } else {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED)
                needed.add(Manifest.permission.READ_EXTERNAL_STORAGE)
        }
        if (needed.isEmpty()) showFilePicker() else permissionLauncher.launch(needed.toTypedArray())
    }

    private fun showFilePicker() {
        val galleryIntent = Intent(Intent.ACTION_GET_CONTENT).apply { type = "image/*" }

        val photoFile = File.createTempFile(
            "PLANT_${SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())}_",
            ".jpg",
            getExternalFilesDir(Environment.DIRECTORY_PICTURES)
        )
        cameraImageUri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", photoFile)
        val cameraIntent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
            putExtra(MediaStore.EXTRA_OUTPUT, cameraImageUri)
        }

        filePickerLauncher.launch(
            Intent.createChooser(galleryIntent, "Select Plant Image").apply {
                putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(cameraIntent))
            }
        )
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (binding.webView.canGoBack()) binding.webView.goBack()
        else super.onBackPressed()
    }
}
