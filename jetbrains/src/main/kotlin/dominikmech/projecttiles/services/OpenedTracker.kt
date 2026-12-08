package dominikmech.projecttiles.services

import com.intellij.openapi.diagnostic.thisLogger
import com.intellij.openapi.project.Project
import com.intellij.openapi.startup.ProjectActivity
import dominikmech.projecttiles.ui.HomeWindow
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Records "last opened" for a project on the dashboard however it was opened (dashboard, recent list,
 * File | Open). Only reads the data file, and writes it only when this folder is on the dashboard.
 */
class OpenedTracker : ProjectActivity {
    override suspend fun execute(project: Project) {
        if (HomeWindow.isHome(project)) return
        val folder = project.basePath ?: return
        withContext(Dispatchers.IO) {
            runCatching { ProjectService.getInstance().markOpenedByPath(folder) }
                .onFailure { thisLogger().info("Project Tiles: could not record that $folder was opened", it) }
        }
    }
}
