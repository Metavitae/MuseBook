package expo.modules.moonbookfolder

import android.content.ContentResolver
import android.database.ContentObserver
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.DocumentsContract
import android.provider.DocumentsContract.Document
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

// A picked folder's items, with name and kind, in ONE question to the storage app.
// expo-file-system asks once per item for its name and again for its kind: over a
// minute in Google Drive on real phones (2026-12-31). Drive may also answer from an old
// list and say it is still loading; then this waits for its signal and asks again.
class MoonbookFolderModule : Module() {
  private class Answer(val items: List<Map<String, Any>>, val loading: Boolean)

  private fun ask(resolver: ContentResolver, tree: Uri, children: Uri, waitMs: Long): Answer {
    val columns = arrayOf(Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE)
    val cursor = resolver.query(children, columns, null, null, null)
      ?: throw IllegalStateException("The folder gave no answer")
    return cursor.use { c ->
      val loading = c.extras?.getBoolean(DocumentsContract.EXTRA_LOADING, false) == true
      if (loading && waitMs > 0) {
        val signal = CountDownLatch(1)
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
          override fun onChange(selfChange: Boolean) = signal.countDown()
        }
        c.registerContentObserver(observer)
        try { signal.await(waitMs, TimeUnit.MILLISECONDS) } finally { c.unregisterContentObserver(observer) }
        return Answer(emptyList(), true)
      }
      val items = mutableListOf<Map<String, Any>>()
      while (c.moveToNext()) {
        val id = c.getString(0) ?: continue
        items.add(mapOf(
          "uri" to DocumentsContract.buildDocumentUriUsingTree(tree, id).toString(),
          "name" to (c.getString(1) ?: ""),
          "folder" to (c.getString(2) == Document.MIME_TYPE_DIR)
        ))
      }
      Answer(items, loading)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("MoonbookFolder")

    AsyncFunction("list") { uri: String, waitMs: Int ->
      val resolver = appContext.reactContext?.contentResolver ?: throw IllegalStateException("No context")
      val folder = Uri.parse(uri)
      val isDocument = folder.pathSegments.size >= 4 && folder.pathSegments[2] == "document"
      val id = if (isDocument) DocumentsContract.getDocumentId(folder) else DocumentsContract.getTreeDocumentId(folder)
      val children = DocumentsContract.buildChildDocumentsUriUsingTree(folder, id)
      if (Build.VERSION.SDK_INT >= 26) {
        try { resolver.refresh(children, null, null) } catch (e: Exception) { } // not every storage app can
      }
      val end = System.currentTimeMillis() + waitMs
      var answer = ask(resolver, folder, children, waitMs.toLong())
      while (answer.loading && System.currentTimeMillis() < end) {
        answer = ask(resolver, folder, children, end - System.currentTimeMillis())
      }
      if (answer.loading) answer = ask(resolver, folder, children, 0) // out of time: what it has now
      mapOf("items" to answer.items, "loading" to answer.loading)
    }
  }
}
