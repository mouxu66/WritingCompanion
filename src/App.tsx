import { useEffect, useState } from "react";
import {
  Sun,
  Moon,
  Plus,
  FileText,
  MessageSquare,
  Save,
  Wand2,
  Focus,
  Trash2,
  Edit2,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { useStore } from "./store";
import { FileTree } from "./components/FileTree";
import { MarkdownEditor } from "./components/MarkdownEditor";
import { MarkdownPreview } from "./components/MarkdownPreview";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ChatPanel } from "./components/ChatPanel";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";

function App() {
  const {
    theme,
    toggleTheme,
    activeTab,
    setActiveTab,
    currentFile,
    setCurrentFile,
    currentContent,
    setCurrentContent,
    fileTree,
    setFileTree,
    isSaved,
    setIsSaved,
    lastSavedTime,
    setLastSavedTime,
    focusMode,
    setFocusMode,
  } = useStore();

  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [renameMode, setRenameMode] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [showNewFileInput, setShowNewFileInput] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    loadFileTree();
  }, []);

  useEffect(() => {
    let saveTimer: NodeJS.Timeout;
    if (currentFile && !isSaved) {
      saveTimer = setTimeout(() => {
        saveCurrentFile();
      }, 1000);
    }
    return () => clearTimeout(saveTimer);
  }, [currentContent, currentFile]);

  const loadFileTree = async () => {
    try {
      const tree = await invoke("get_file_tree");
      setFileTree(tree as any);
    } catch (error) {
      console.error("Failed to load file tree:", error);
    }
  };

  const handleFileSelect = async (path: string) => {
    if (currentFile && !isSaved) {
      await saveCurrentFile();
    }
    try {
      const content = await invoke("read_file", { path });
      setCurrentFile(path);
      setCurrentContent(content as string);
      setIsSaved(true);
    } catch (error) {
      console.error("Failed to read file:", error);
    }
  };

  const saveCurrentFile = async () => {
    if (!currentFile) return;
    try {
      await invoke("write_file", {
        path: currentFile,
        content: currentContent,
      });
      setIsSaved(true);
      setLastSavedTime(new Date());
    } catch (error) {
      console.error("Failed to save file:", error);
    }
  };

  const handleCreateFile = async () => {
    if (!newFileName.trim()) {
      setShowNewFileInput(false);
      return;
    }
    const fileName = newFileName.endsWith(".md")
      ? newFileName
      : `${newFileName}.md`;
    try {
      const path = await invoke("create_file", { name: fileName });
      setShowNewFileInput(false);
      setNewFileName("");
      await loadFileTree();
      await handleFileSelect(path as string);
    } catch (error) {
      console.error("Failed to create file:", error);
    }
  };

  const handleDeleteFile = async () => {
    if (!currentFile) return;
    try {
      await invoke("delete_file", { path: currentFile });
      setCurrentFile(null);
      setCurrentContent("");
      setIsSaved(true);
      await loadFileTree();
    } catch (error) {
      console.error("Failed to delete file:", error);
    }
  };

  const handleRenameFile = async () => {
    if (!currentFile || !renameInput.trim()) {
      setRenameMode(false);
      return;
    }
    const fileName = renameInput.endsWith(".md")
      ? renameInput
      : `${renameInput}.md`;
    try {
      const newPath = await invoke("rename_file", {
        oldPath: currentFile,
        newName: fileName,
      });
      setRenameMode(false);
      setRenameInput("");
      setCurrentFile(newPath as string);
      await loadFileTree();
    } catch (error) {
      console.error("Failed to rename file:", error);
    }
  };

  const handleAiContinue = async () => {
    if (!currentContent) return;
    setIsAiGenerating(true);
    try {
      const prompt = currentContent.slice(-2000);
      const continuation = await invoke("call_openclaw", { prompt });
      setCurrentContent(currentContent + continuation);
      setIsSaved(false);
    } catch (error) {
      console.error("Failed to get AI continuation:", error);
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleChatMessage = async (message: string): Promise<string> => {
    try {
      const response = await invoke("call_openclaw", { prompt: message });
      return response as string;
    } catch (error) {
      throw error;
    }
  };

  const getCurrentFileName = () => {
    if (!currentFile) return "未命名";
    return currentFile.split(/[\\/]/).pop() || "未命名";
  };

  const wordCount = currentContent
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
  const charCount = currentContent.length;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      {!focusMode && (
        <aside className="w-64 bg-muted/50 border-r flex flex-col backdrop-blur-md transition-all duration-200 ease-out">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">写作伴侣</h2>
          </div>

          <div className="flex border-b">
            <button
              className={`flex-1 py-2 text-sm font-medium transition-all duration-200 ease-out ${
                activeTab === "files"
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setActiveTab("files")}
            >
              <div className="flex items-center justify-center gap-2">
                <FileText className="h-4 w-4" />
                文件
              </div>
            </button>
            <button
              className={`flex-1 py-2 text-sm font-medium transition-all duration-200 ease-out ${
                activeTab === "chat"
                  ? "border-b-2 border-primary text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() => setActiveTab("chat")}
            >
              <div className="flex items-center justify-center gap-2">
                <MessageSquare className="h-4 w-4" />
                对话
              </div>
            </button>
          </div>

          <div className="flex-1 overflow-hidden">
            {activeTab === "files" ? (
              <div className="h-full flex flex-col">
                <div className="p-2">
                  {showNewFileInput ? (
                    <div className="flex gap-2">
                      <Input
                        value={newFileName}
                        onChange={(e) => setNewFileName(e.target.value)}
                        placeholder="文件名.md"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleCreateFile();
                          else if (e.key === "Escape") {
                            setShowNewFileInput(false);
                            setNewFileName("");
                          }
                        }}
                      />
                      <Button
                        size="sm"
                        onClick={handleCreateFile}
                        className="h-9"
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setShowNewFileInput(false);
                          setNewFileName("");
                        }}
                        className="h-9"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setShowNewFileInput(true)}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      新建文档
                    </Button>
                  )}
                </div>
                <div className="flex-1 overflow-auto">
                  <FileTree nodes={fileTree} onFileSelect={handleFileSelect} />
                </div>
              </div>
            ) : (
              <ChatPanel onSendMessage={handleChatMessage} />
            )}
          </div>

          <div className="p-4 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              className="w-full"
            >
              {theme === "light" ? (
                <Moon className="mr-2 h-4 w-4" />
              ) : (
                <Sun className="mr-2 h-4 w-4" />
              )}
              {theme === "light" ? "深色" : "浅色"}主题
            </Button>
          </div>
        </aside>
      )}

      <main className="flex-1 flex flex-col">
        <header
          className={`h-14 border-b flex items-center justify-between px-4 backdrop-blur-md transition-all duration-200 ease-out ${
            focusMode ? "opacity-0 hover:opacity-100" : ""
          }`}
        >
          <div className="flex items-center gap-2">
            {focusMode && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFocusMode(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
            {currentFile && (
              <>
                {renameMode ? (
                  <div className="flex items-center gap-2">
                    <Input
                      value={renameInput}
                      onChange={(e) => setRenameInput(e.target.value)}
                      className="h-8 w-48"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRenameFile();
                        else if (e.key === "Escape") {
                          setRenameMode(false);
                          setRenameInput("");
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleRenameFile}
                      className="h-8 w-8 p-0"
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setRenameMode(false);
                        setRenameInput("");
                      }}
                      className="h-8 w-8 p-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-medium">{getCurrentFileName()}</h1>
                    {!isSaved && (
                      <span className="text-xs text-muted-foreground">
                        (未保存)
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
            {!currentFile && <h1 className="text-lg font-medium">欢迎使用写作伴侣</h1>}
          </div>

          <div className="flex items-center gap-2">
            {currentFile && (
              <>
                <div className="flex items-center gap-1 border rounded-md p-1">
                  <Button
                    variant={viewMode === "edit" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setViewMode("edit")}
                    className="h-7"
                  >
                    编辑
                  </Button>
                  <Button
                    variant={viewMode === "preview" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setViewMode("preview")}
                    className="h-7"
                  >
                    预览
                  </Button>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={saveCurrentFile}
                  disabled={isSaved}
                >
                  <Save className="h-4 w-4 mr-1" />
                  保存
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleAiContinue}
                  disabled={isAiGenerating || !currentContent}
                >
                  {isAiGenerating ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    <Wand2 className="h-4 w-4 mr-1" />
                  )}
                  AI 续写
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFocusMode(!focusMode)}
                >
                  <Focus className="h-4 w-4 mr-1" />
                  {focusMode ? "退出专注" : "专注模式"}
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRenameInput(getCurrentFileName());
                    setRenameMode(true);
                  }}
                >
                  <Edit2 className="h-4 w-4" />
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          {currentFile ? (
            viewMode === "edit" ? (
              <MarkdownEditor
                content={currentContent}
                onChange={(content) => {
                  setCurrentContent(content);
                  setIsSaved(false);
                }}
              />
            ) : (
              <MarkdownPreview content={currentContent} />
            )
          ) : (
            <div className="h-full flex items-center justify-center">
              <div className="text-center p-8">
                <FileText className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                <h2 className="text-xl font-semibold mb-2">开始写作</h2>
                <p className="text-muted-foreground mb-4">
                  点击左侧"新建文档"创建新文件，或选择已有文件开始编辑
                </p>
                {!showNewFileInput && (
                  <Button onClick={() => setShowNewFileInput(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    新建文档
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        {currentFile && (
          <footer
            className={`h-8 border-t flex items-center justify-between px-4 text-xs text-muted-foreground backdrop-blur-md transition-all duration-200 ease-out ${
              focusMode ? "opacity-0 hover:opacity-100" : ""
            }`}
          >
            <div className="flex items-center gap-4">
              <span>{wordCount} 字</span>
              <span>{charCount} 字符</span>
            </div>
            <div>
              {lastSavedTime && (
                <span>
                  最后保存于 {lastSavedTime.toLocaleTimeString()}
                </span>
              )}
            </div>
          </footer>
        )}
      </main>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="删除文档"
        description={`确定要删除 "${getCurrentFileName()}" 吗？此操作无法撤销。`}
        onConfirm={handleDeleteFile}
        confirmText="删除"
      />
    </div>
  );
}

export default App;
