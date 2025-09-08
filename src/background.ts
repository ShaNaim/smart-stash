// Background service worker for SmartStash Chrome Extension

// Install event - runs when extension is first installed
chrome.runtime.onInstalled.addListener(() => {
  console.log("SmartStash extension installed");
});

// Handle extension icon click to open side panel
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id) {
    await chrome.sidePanel.open({ windowId: tab.windowId });
  }
});

// Handle messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "saveNote") {
    saveNote(request.note)
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true; // Keep the message channel open for async response
  }

  if (request.action === "getNotes") {
    getNotes()
      .then((notes) => sendResponse({ success: true, notes }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (request.action === "deleteNote") {
    deleteNote(request.noteId)
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

// Note interface
interface Note {
  id: string;
  title: string;
  category: string;
  subcategory: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

// Save a note to Chrome storage
async function saveNote(note: Omit<Note, "id" | "createdAt" | "updatedAt">): Promise<void> {
  try {
    const noteId = Date.now().toString();
    const timestamp = new Date().toISOString();

    const fullNote: Note = {
      id: noteId,
      ...note,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    // Get existing notes
    const result = await chrome.storage.local.get(["notes"]);
    const existingNotes: Note[] = result.notes || [];

    // Add new note
    existingNotes.push(fullNote);

    // Save back to storage
    await chrome.storage.local.set({ notes: existingNotes });

    console.log("Note saved successfully:", fullNote);
  } catch (error) {
    console.error("Error saving note:", error);
    throw error;
  }
}

// Get all notes from Chrome storage
async function getNotes(): Promise<Note[]> {
  try {
    const result = await chrome.storage.local.get(["notes"]);
    return result.notes || [];
  } catch (error) {
    console.error("Error getting notes:", error);
    throw error;
  }
}

// Delete a note by ID
async function deleteNote(noteId: string): Promise<void> {
  try {
    const result = await chrome.storage.local.get(["notes"]);
    const existingNotes: Note[] = result.notes || [];

    const filteredNotes = existingNotes.filter((note) => note.id !== noteId);

    await chrome.storage.local.set({ notes: filteredNotes });

    console.log("Note deleted successfully:", noteId);
  } catch (error) {
    console.error("Error deleting note:", error);
    throw error;
  }
}
