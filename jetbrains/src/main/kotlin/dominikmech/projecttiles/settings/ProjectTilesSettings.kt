package dominikmech.projecttiles.settings

import com.intellij.openapi.components.BaseState
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.SimplePersistentStateComponent
import com.intellij.openapi.components.State
import com.intellij.openapi.components.Storage
import com.intellij.openapi.components.service

class ProjectTilesState : BaseState() {
    var openInNewWindow by property(false)
    var openInHomeWindow by property(true)
    var columns by property(3)
    var tileSize by string("normal")
    var showPath by property(true)
    var showDescription by property(true)
    var showLanguages by property(true)
    var showGit by property(true)
    var showOpened by property(true)
    var sortBy by string("manual")
    var fetchRemote by property(true)
    var metadataCacheMinutes by property(10)
    var languageCacheHours by property(12)
    var maxFilesScanned by property(15000)
    var languageIgnoreDirs by string(DEFAULT_IGNORE_DIRS.joinToString(", "))
}

@Service(Service.Level.APP)
@State(name = "ProjectTiles", storages = [Storage("projectTiles.xml")])
class ProjectTilesSettings : SimplePersistentStateComponent<ProjectTilesState>(ProjectTilesState()) {
    val openInNewWindow get() = state.openInNewWindow
    val openInHomeWindow get() = state.openInHomeWindow
    val columns get() = state.columns.coerceIn(1, 6)
    val tileSize get() = if (state.tileSize == "compact") "compact" else "normal"
    val showPath get() = state.showPath
    val showDescription get() = state.showDescription
    val showLanguages get() = state.showLanguages
    val showGit get() = state.showGit
    val showOpened get() = state.showOpened
    val sortBy: String get() = state.sortBy?.takeIf { it in SORT_ORDERS } ?: "manual"
    val fetchRemote get() = state.fetchRemote
    val gitTtlMs get() = state.metadataCacheMinutes.coerceAtLeast(0) * 60_000L
    val languagesTtlMs get() = state.languageCacheHours.coerceAtLeast(0) * 3_600_000L
    val maxFilesScanned get() = state.maxFilesScanned.coerceAtLeast(100)
    val ignoreDirs: List<String> get() = (state.languageIgnoreDirs ?: "").split(',').map { it.trim() }.filter { it.isNotEmpty() }

    companion object {
        fun getInstance(): ProjectTilesSettings = service()
    }
}

/** Tile orders inside a collection; "manual" is the drag & drop order. Same values as the VS Code setting. */
val SORT_ORDERS = listOf("manual", "name", "added", "opened")

val DEFAULT_IGNORE_DIRS = listOf(
    ".git", ".svn", ".hg", "node_modules", "bower_components", "vendor", "Library", "Temp", "Logs", "UserSettings",
    "obj", "bin", "build", "Build", "Builds", "dist", "out", "target", ".idea", ".vs", ".vscode", "__pycache__",
    ".venv", "venv", "env", ".next", ".nuxt", "coverage", ".gradle", "Pods", "DerivedData", ".dart_tool", ".cache",
    ".godot", ".import",
)
