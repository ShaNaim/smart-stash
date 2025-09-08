// SmartStash Popup Script

interface Note {
  id: string;
  title: string;
  category: string;
  subcategory: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

class SmartStashPopup {
  private currentTab: string = "add-note";
  private notes: Note[] = [];

  constructor() {
    this.init();
  }

  private init(): void {
    this.setupTabNavigation();
    this.setupNoteForm();
    this.setupNotesView();
    this.loadNotes();
  }

  private setupTabNavigation(): void {
    const tabButtons = document.querySelectorAll(".tab-button");
    const tabContents = document.querySelectorAll(".tab-content");

    tabButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const tabId = button.getAttribute("data-tab")!;

        // Update button states
        tabButtons.forEach((btn) => btn.classList.remove("active"));
        button.classList.add("active");

        // Update content visibility
        tabContents.forEach((content) => content.classList.remove("active"));
        const targetContent = document.getElementById(tabId);
        if (targetContent) {
          targetContent.classList.add("active");
        }

        this.currentTab = tabId;

        // Load notes when switching to view notes tab
        if (tabId === "view-notes") {
          this.loadNotes();
        }
      });
    });
  }

  private setupNoteForm(): void {
    const form = document.getElementById("note-form") as HTMLFormElement;
    const clearButton = document.getElementById("clear-form");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.saveNote();
    });

    clearButton?.addEventListener("click", () => {
      this.clearForm();
    });
  }

  private setupNotesView(): void {
    const filterSelect = document.getElementById("filter-category") as HTMLSelectElement;

    filterSelect.addEventListener("change", () => {
      this.filterNotes(filterSelect.value);
    });
  }

  private async saveNote(): Promise<void> {
    const form = document.getElementById("note-form") as HTMLFormElement;
    const formData = new FormData(form);
    const submitButton = form.querySelector('button[type="submit"]') as HTMLButtonElement;
    const buttonText = submitButton.querySelector(".btn-text") as HTMLElement;
    const buttonLoading = submitButton.querySelector(".btn-loading") as HTMLElement;

    // Show loading state
    submitButton.disabled = true;
    buttonText.style.display = "none";
    buttonLoading.style.display = "inline";

    try {
      const note = {
        title: formData.get("title") as string,
        category: formData.get("category") as string,
        subcategory: (formData.get("subcategory") as string) || "",
        content: formData.get("content") as string,
      };

      // Validate required fields
      if (!note.title.trim() || !note.category || !note.content.trim()) {
        throw new Error("Please fill in all required fields");
      }

      // Send message to background script
      const response = await this.sendMessage({ action: "saveNote", note });

      if (response.success) {
        this.showStatus("Note saved successfully!", "success");
        this.clearForm();

        // Switch to view notes tab and refresh
        setTimeout(() => {
          this.switchToTab("view-notes");
          this.loadNotes();
        }, 1000);
      } else {
        throw new Error(response.error || "Failed to save note");
      }
    } catch (error) {
      this.showStatus(error instanceof Error ? error.message : "Failed to save note", "error");
    } finally {
      // Reset loading state
      submitButton.disabled = false;
      buttonText.style.display = "inline";
      buttonLoading.style.display = "none";
    }
  }

  private async loadNotes(): Promise<void> {
    const loadingElement = document.getElementById("notes-loading");
    const containerElement = document.getElementById("notes-container");
    const noNotesElement = document.getElementById("no-notes");

    if (loadingElement) loadingElement.style.display = "block";
    if (containerElement) containerElement.innerHTML = "";
    if (noNotesElement) noNotesElement.style.display = "none";

    try {
      const response = await this.sendMessage({ action: "getNotes" });

      if (response.success) {
        this.notes = response.notes.sort((a: Note, b: Note) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        this.displayNotes(this.notes);
      } else {
        throw new Error(response.error || "Failed to load notes");
      }
    } catch (error) {
      console.error("Error loading notes:", error);
      this.showStatus("Failed to load notes", "error");
    } finally {
      if (loadingElement) loadingElement.style.display = "none";
    }
  }

  private displayNotes(notes: Note[]): void {
    const container = document.getElementById("notes-container");
    const noNotesElement = document.getElementById("no-notes");

    if (!container) return;

    if (notes.length === 0) {
      container.innerHTML = "";
      if (noNotesElement) noNotesElement.style.display = "block";
      return;
    }

    if (noNotesElement) noNotesElement.style.display = "none";

    container.innerHTML = notes.map((note) => this.createNoteCard(note)).join("");

    // Add event listeners for delete buttons
    container.querySelectorAll(".note-btn.delete").forEach((button) => {
      button.addEventListener("click", (e) => {
        const noteId = (e.target as HTMLElement).getAttribute("data-note-id");
        if (noteId) {
          this.deleteNote(noteId);
        }
      });
    });
  }

  private createNoteCard(note: Note): string {
    const createdDate = new Date(note.createdAt).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    return `
      <div class="note-card">
        <div class="note-header">
          <h4 class="note-title">${this.escapeHtml(note.title)}</h4>
        </div>
        <div class="note-meta">
          <span class="note-tag">${this.escapeHtml(note.category)}</span>
          ${note.subcategory ? `<span class="note-tag subcategory">${this.escapeHtml(note.subcategory)}</span>` : ""}
        </div>
        <div class="note-content">${this.escapeHtml(note.content)}</div>
        <div class="note-actions">
          <button class="note-btn delete" data-note-id="${note.id}">Delete</button>
        </div>
        <div class="note-date">${createdDate}</div>
      </div>
    `;
  }

  private async deleteNote(noteId: string): Promise<void> {
    if (!confirm("Are you sure you want to delete this note?")) {
      return;
    }

    try {
      const response = await this.sendMessage({ action: "deleteNote", noteId });

      if (response.success) {
        this.showStatus("Note deleted successfully!", "success");
        this.loadNotes(); // Refresh the notes list
      } else {
        throw new Error(response.error || "Failed to delete note");
      }
    } catch (error) {
      this.showStatus(error instanceof Error ? error.message : "Failed to delete note", "error");
    }
  }

  private filterNotes(category: string): void {
    const filteredNotes = category ? this.notes.filter((note) => note.category === category) : this.notes;

    this.displayNotes(filteredNotes);
  }

  private clearForm(): void {
    const form = document.getElementById("note-form") as HTMLFormElement;
    form.reset();
    this.hideStatus();
  }

  private switchToTab(tabId: string): void {
    const tabButton = document.querySelector(`[data-tab="${tabId}"]`) as HTMLElement;
    if (tabButton) {
      tabButton.click();
    }
  }

  private showStatus(message: string, type: "success" | "error"): void {
    const statusElement = document.getElementById("save-status");
    if (statusElement) {
      statusElement.textContent = message;
      statusElement.className = `status-message ${type}`;
      statusElement.style.display = "block";

      // Auto-hide success messages
      if (type === "success") {
        setTimeout(() => this.hideStatus(), 3000);
      }
    }
  }

  private hideStatus(): void {
    const statusElement = document.getElementById("save-status");
    if (statusElement) {
      statusElement.style.display = "none";
    }
  }

  private escapeHtml(text: string): string {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  private sendMessage(message: any): Promise<any> {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(message, resolve);
    });
  }
}

// Initialize popup when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  new SmartStashPopup();
});
