import { FileText, Folder, ChevronRight, ChevronDown } from "lucide-react";
import { useStore, FileNode as FileNodeType } from "../store";
import { useState } from "react";

interface FileTreeProps {
  nodes: FileNodeType[];
  onFileSelect?: (path: string) => void;
}

export const FileTreeItem = ({
  node,
  level = 0,
  onFileSelect,
}: {
  node: FileNodeType;
  level?: number;
  onFileSelect?: (path: string) => void;
}) => {
  const [expanded, setExpanded] = useState(true);
  const { currentFile } = useStore();
  const isActive = currentFile === node.path;

  if (node.isDir) {
    return (
      <div>
        <div
          className="flex items-center py-1 px-2 cursor-pointer hover:bg-accent rounded-sm transition-all duration-200 ease-out"
          style={{ paddingLeft: `${level * 16 + 8}px` }}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (
            <ChevronDown className="h-4 w-4 mr-1 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 mr-1 text-muted-foreground" />
          )}
          <Folder className="h-4 w-4 mr-2 text-blue-500" />
          <span className="text-sm truncate">{node.name}</span>
        </div>
        {expanded && node.children?.map((child, i) => (
          <FileTreeItem
            key={i}
            node={child}
            level={level + 1}
            onFileSelect={onFileSelect}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center py-1 px-2 cursor-pointer rounded-sm transition-all duration-200 ease-out ${
        isActive ? "bg-accent text-accent-foreground" : "hover:bg-accent"
      }`}
      style={{ paddingLeft: `${level * 16 + 8}px` }}
      onClick={() => {
        if (onFileSelect) onFileSelect(node.path);
      }}
    >
      <FileText className="h-4 w-4 mr-2 text-gray-400" />
      <span className="text-sm truncate">{node.name}</span>
    </div>
  );
};

export const FileTree = ({ nodes, onFileSelect }: FileTreeProps) => {
  return (
    <div className="py-2">
      {nodes.length === 0 ? (
        <div className="p-4 text-center text-muted-foreground text-sm">
          没有文档
        </div>
      ) : (
        nodes.map((node, i) => (
          <FileTreeItem
            key={i}
            node={node}
            onFileSelect={onFileSelect}
          />
        ))
      )}
    </div>
  );
};
