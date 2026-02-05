"use client";

import { useState, useMemo } from "react";
import {
  Search,
  Terminal,
  Server,
  FolderOpen,
  Package,
  Play,
  Activity,
  Monitor,
  Copy,
  Check,
  ChevronDown,
  ChevronRight,
  Zap,
  BookOpen,
  Command,
  LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ============= TYPES =============

interface Command {
  cmd: string;
  desc?: string;
}

interface Step {
  step: number;
  cmd: string;
  desc: string;
}

interface Note {
  label: string;
  desc: string;
  color: string;
}

interface Section {
  title: string;
  content?: string;
  commands?: Command[];
  steps?: Step[];
  notes?: Note[];
  tip?: string;
}

interface Lesson {
  id: number;
  title: string;
  icon: LucideIcon;
  color: string;
  goal: string;
  sections: Section[];
}

// ============= DATA =============

const LESSONS: Lesson[] = [
  {
    id: 1,
    title: "Onboarding & Access",
    icon: Server,
    color: "from-[#58a6ff] to-[#79c0ff]",
    goal: "Get your credentials and log in.",
    sections: [
      {
        title: "Applying for an Account",
        content: `If you are a research student (MS/PhD), apply by emailing \`hpc@iiit.ac.in\` (CC your advisor):

**Subject:** Application for Ada account
**Details:** Name, Roll Number, Research Center, Faculty Advisor, Preferred Login ID.`,
      },
      {
        title: "Logging In",
        commands: [
          { cmd: "ssh username@ada.iiit.ac.in", desc: "Standard SSH login" },
          {
            cmd: "mosh username@ada.iiit.ac.in",
            desc: "Persistent session (unstable internet)",
          },
        ],
      },
    ],
  },
  {
    id: 2,
    title: "Checking Cluster Status",
    icon: Activity,
    color: "from-[#3fb950] to-[#56d364]",
    goal: "Know which nodes are free before submitting jobs.",
    sections: [
      {
        title: "Partition Status",
        commands: [
          { cmd: "sinfo -a", desc: "Check all partition status" },
          { cmd: "pestat -G", desc: "Quick GPU availability overview" },
        ],
        notes: [
          {
            label: "idle",
            desc: "Completely free (Best target)",
            color: "text-[#3fb950]",
          },
          {
            label: "mix",
            desc: "Partially used, has some free resources",
            color: "text-[#d29922]",
          },
          { label: "alloc", desc: "Fully busy", color: "text-[#db6d28]" },
          {
            label: "down/drain",
            desc: "Avoid these (broken or maintenance)",
            color: "text-[#f85149]",
          },
        ],
      },
    ],
  },
  {
    id: 3,
    title: "File Management & Transfer",
    icon: FolderOpen,
    color: "from-[#d29922] to-[#e3b341]",
    goal: "Move data in/out and manage storage quotas.",
    sections: [
      {
        title: "Upload to Ada",
        commands: [
          {
            cmd: "scp C:\\Users\\Path\\file.py username@ada.iiit.ac.in:~/project_folder/",
            desc: "Upload a file",
          },
          {
            cmd: "scp -r C:\\Users\\Path\\folder username@ada.iiit.ac.in:~/project_folder/",
            desc: "Upload a folder",
          },
        ],
      },
      {
        title: "Download from Ada",
        commands: [
          {
            cmd: "scp username@ada.iiit.ac.in:~/project_folder/log.txt C:\\Users\\Path\\",
            desc: "Download a file",
          },
          {
            cmd: "scp -r username@ada.iiit.ac.in:~/project_folder C:\\Users\\Path\\",
            desc: "Download a folder",
          },
        ],
      },
      {
        title: "Managing Files",
        commands: [
          { cmd: "ls -lh file.py", desc: "Check file size (human readable)" },
          { cmd: "du -sh foldername", desc: "Check directory size" },
          { cmd: "rm file.txt", desc: "Delete a file" },
          { cmd: "rm -rf foldername", desc: "Force delete a folder" },
        ],
      },
    ],
  },
  {
    id: 4,
    title: "Environment Setup",
    icon: Package,
    color: "from-[#a371f7] to-[#bc8cff]",
    goal: "Install Python libraries properly.",
    sections: [
      {
        title: "The Golden Rule",
        content:
          "**Never** install heavy libraries on the Login Node. Always request a compute node first!",
      },
      {
        title: "Creating an Environment",
        steps: [
          {
            step: 1,
            cmd: "sinteractive -c 9 -A <your_account>",
            desc: "Get a compute node first",
          },
          {
            step: 2,
            cmd: "conda create -n MyEnv python=3.12 -y",
            desc: "Create environment",
          },
          {
            step: 3,
            cmd: "conda activate MyEnv",
            desc: "Activate environment",
          },
          { step: 4, cmd: "conda env list", desc: "View all environments" },
        ],
        tip: "If conda isn't found, run: `source ~/miniconda3/etc/profile.d/conda.sh`",
      },
    ],
  },
  {
    id: 5,
    title: "Job Submission",
    icon: Play,
    color: "from-[#f85149] to-[#ff7b72]",
    goal: "Run your training scripts robustly.",
    sections: [
      {
        title: "Mode A: Interactive (Debugging)",
        content: "Use this to code, debug, or install libraries.",
        commands: [
          {
            cmd: "sinteractive -c 9 -g 1 -p short --time=2:00:00",
            desc: "Request interactive session",
          },
        ],
        notes: [
          {
            label: "-c 9",
            desc: "Request 9 CPU cores",
            color: "text-[#58a6ff]",
          },
          { label: "-g 1", desc: "Request 1 GPU", color: "text-[#3fb950]" },
          {
            label: "-p short",
            desc: "Short partition",
            color: "text-[#a371f7]",
          },
          {
            label: "--time=2:00:00",
            desc: "Max 2 hours",
            color: "text-[#d29922]",
          },
        ],
      },
      {
        title: "Mode B: Batch (Production)",
        content:
          "Use this for long training runs. See the Templates section for a ready-to-use script.",
      },
    ],
  },
  {
    id: 6,
    title: "Monitoring & Debugging",
    icon: Monitor,
    color: "from-[#79c0ff] to-[#a5d6ff]",
    goal: "See what your code is doing right now.",
    sections: [
      {
        title: "Check Your Jobs",
        commands: [
          { cmd: "squeue -u $USER", desc: "See your job status/ID" },
          {
            cmd: "tail -f training_log_<job_id>.txt",
            desc: "Watch logs in real-time",
          },
          { cmd: "scancel <job_id>", desc: "Kill a running job" },
        ],
      },
      {
        title: "Live GPU Monitoring",
        steps: [
          {
            step: 1,
            cmd: "squeue -u $USER",
            desc: "Find which node your job is on",
          },
          { step: 2, cmd: "ssh gnode057", desc: "SSH into that node" },
          { step: 3, cmd: "watch nvidia-smi", desc: "Watch GPU usage live" },
        ],
      },
    ],
  },
  {
    id: 7,
    title: "Remote Jupyter",
    icon: Terminal,
    color: "from-[#a371f7] to-[#d2a8ff]",
    goal: "Run Jupyter on server, view on laptop.",
    sections: [
      {
        title: "Setup Steps",
        steps: [
          {
            step: 1,
            cmd: "jupyter notebook --no-browser --port=8889",
            desc: "Start Jupyter on Ada (compute node)",
          },
          {
            step: 2,
            cmd: "ssh -N -f -L 8889:localhost:8889 username@ada.iiit.ac.in",
            desc: "Tunnel on your laptop",
          },
          {
            step: 3,
            cmd: "Open localhost:8889 in browser",
            desc: "Paste the token from Jupyter",
          },
        ],
      },
    ],
  },
];

const QUICK_REFERENCE = [
  { task: "Check Nodes", cmd: "sinfo -a", hint: "Look for 'idle'" },
  { task: "Check GPUs", cmd: "pestat -G", hint: "" },
  { task: "My Jobs", cmd: "squeue -u $USER", hint: "" },
  { task: "Real-time Log", cmd: "tail -f log_file.txt", hint: "" },
  { task: "Interactive Session", cmd: "sinteractive -c 10 -g 1", hint: "" },
  { task: "Submit Job", cmd: "sbatch script.sh", hint: "" },
  { task: "Kill Job", cmd: "scancel <job_id>", hint: "" },
  { task: "Folder Size", cmd: "du -sh folder_name", hint: "" },
];

const BATCH_TEMPLATE = `#!/bin/bash
#SBATCH --job-name=MyTrainingJob
#SBATCH --account=research      # or your lab account (irel, cvit, etc.)
#SBATCH --gres=gpu:1            # Number of GPUs
#SBATCH --cpus-per-task=10      # 10:1 CPU:GPU ratio recommended
#SBATCH --time=12:00:00         # Max runtime
#SBATCH --output=training_log_%j.txt

echo "Job Started on $(hostname)"

# 1. Setup Scratch Directory (Fast Temporary Storage)
export SCRATCH_DIR="/scratch/\$USER/\$SLURM_JOB_ID"
mkdir -p \$SCRATCH_DIR

# 2. Copy Code/Data to Scratch
cp -r ~/MyProject/* \$SCRATCH_DIR/
cd \$SCRATCH_DIR

# 3. Environment Setup
source ~/miniconda3/etc/profile.d/conda.sh
conda activate MyEnv

# 4. Run Training
echo "Starting Script..."
python main.py
echo "Script Finished."

# 5. Copy Results Back to Home
cp -r \$SCRATCH_DIR/checkpoints ~/MyProject/
# Clean up scratch
rm -rf \$SCRATCH_DIR`;

// ============= COMPONENTS =============

function parseContent(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*.+?\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIndex = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const matchedText = match[0];
    if (matchedText.startsWith("**")) {
      parts.push(
        <strong key={keyIndex++} className="text-[#e6edf3] font-semibold">
          {matchedText.slice(2, -2)}
        </strong>,
      );
    } else if (matchedText.startsWith("`")) {
      parts.push(
        <code
          key={keyIndex++}
          className="px-1.5 py-0.5 bg-[#161b22] border border-[#30363d] rounded text-[#79c0ff] font-mono text-xs"
        >
          {matchedText.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function CopyButton({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      // Try modern clipboard API first
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for older browsers or insecure contexts
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        textArea.style.top = "-9999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy text:", error);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className={cn(
        "p-1.5 rounded-md transition-all duration-150",
        copied
          ? "text-[#3fb950] bg-[#3fb950]/10"
          : "text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d]",
        className,
      )}
    >
      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

function CommandBlock({ cmd }: { cmd: string; desc?: string }) {
  return (
    <div className="group flex items-center gap-2 bg-[#0d1117] border border-[#21262d] rounded-md px-3 py-2 font-mono text-sm">
      <code className="flex-1 text-[#e6edf3] overflow-x-auto">{cmd}</code>
      <CopyButton text={cmd} />
    </div>
  );
}

function LessonCard({
  lesson,
  isExpanded,
  onToggle,
}: {
  lesson: Lesson;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const Icon = lesson.icon;

  return (
    <div className="bg-[#0d1117] border border-[#21262d] rounded-md overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-4 py-4 flex items-center gap-4 text-left hover:bg-[#161b22] transition-colors"
      >
        <div
          className={cn(
            "w-10 h-10 rounded-md bg-gradient-to-br flex items-center justify-center",
            lesson.color,
          )}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[#7d8590] text-xs font-medium">
              Lesson {lesson.id}
            </span>
          </div>
          <h3 className="font-semibold text-[#e6edf3] truncate">
            {lesson.title}
          </h3>
        </div>
        {isExpanded ? (
          <ChevronDown className="w-5 h-5 text-[#7d8590]" />
        ) : (
          <ChevronRight className="w-5 h-5 text-[#7d8590]" />
        )}
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-[#21262d] pt-4">
          <p className="text-sm text-[#7d8590]">
            <span className="text-[#3fb950] font-medium">Goal:</span>{" "}
            {lesson.goal}
          </p>

          {lesson.sections.map((section, idx) => (
            <div key={idx} className="space-y-3">
              <h4 className="text-sm font-medium text-[#e6edf3]">
                {section.title}
              </h4>

              {section.content && (
                <p className="text-sm text-[#7d8590] leading-relaxed whitespace-pre-line">
                  {parseContent(section.content)}
                </p>
              )}

              {section.commands && (
                <div className="space-y-2">
                  {section.commands.map((c: Command, i: number) => (
                    <div key={i}>
                      <CommandBlock cmd={c.cmd} />
                      {c.desc && (
                        <p className="text-xs text-[#7d8590] mt-1 ml-1">
                          {c.desc}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {section.steps && (
                <div className="space-y-3">
                  {section.steps.map((s: Step) => (
                    <div key={s.step} className="flex gap-3">
                      <div className="w-6 h-6 rounded-full bg-[#21262d] flex items-center justify-center shrink-0 mt-1">
                        <span className="text-xs font-bold text-[#7d8590]">
                          {s.step}
                        </span>
                      </div>
                      <div className="flex-1 space-y-1">
                        <CommandBlock cmd={s.cmd} />
                        <p className="text-xs text-[#7d8590]">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section.notes && (
                <div className="bg-[#161b22] border border-[#21262d] rounded-md p-3 space-y-1.5">
                  {section.notes.map((n: Note, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <code className={cn("font-mono font-medium", n.color)}>
                        {n.label}
                      </code>
                      <span className="text-[#484f58]">-</span>
                      <span className="text-[#7d8590]">{n.desc}</span>
                    </div>
                  ))}
                </div>
              )}

              {section.tip && (
                <div className="bg-[#d29922]/10 border border-[#d29922]/30 rounded-md px-3 py-2">
                  <p className="text-xs text-[#d29922]">
                    Tip: {parseContent(section.tip)}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============= MAIN COMPONENT =============

export function AdaHPCGuide() {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedLessons, setExpandedLessons] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<
    "lessons" | "cheatsheet" | "templates"
  >("lessons");
  const [templateCopied, setTemplateCopied] = useState(false);

  const toggleLesson = (id: number) => {
    setExpandedLessons((prev) =>
      prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id],
    );
  };

  const filteredQuickRef = useMemo(() => {
    if (!searchQuery.trim()) return QUICK_REFERENCE;
    const q = searchQuery.toLowerCase();
    return QUICK_REFERENCE.filter(
      (item) =>
        item.task.toLowerCase().includes(q) ||
        item.cmd.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const filteredLessons = useMemo(() => {
    if (!searchQuery.trim()) return LESSONS;
    const q = searchQuery.toLowerCase();
    return LESSONS.filter(
      (lesson) =>
        lesson.title.toLowerCase().includes(q) ||
        lesson.goal.toLowerCase().includes(q) ||
        lesson.sections.some(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.commands?.some(
              (c: Command) =>
                c.cmd.toLowerCase().includes(q) ||
                c.desc?.toLowerCase().includes(q),
            ) ||
            s.steps?.some(
              (st: Step) =>
                st.cmd.toLowerCase().includes(q) ||
                st.desc.toLowerCase().includes(q),
            ),
        ),
    );
  }, [searchQuery]);

  const handleCopyTemplate = async () => {
    try {
      // Try modern clipboard API first
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(BATCH_TEMPLATE);
      } else {
        // Fallback for older browsers or insecure contexts
        const textArea = document.createElement("textarea");
        textArea.value = BATCH_TEMPLATE;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        textArea.style.top = "-9999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
      setTemplateCopied(true);
      setTimeout(() => setTemplateCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy template:", error);
    }
  };

  return (
    <div className="min-h-full bg-[#010409]">
      {/* Hero Section */}
      <div className="bg-[#0d1117] border-b border-[#21262d] px-4 py-6">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#3fb950] to-[#58a6ff] flex items-center justify-center">
              <Terminal className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#e6edf3]">
                Ada HPC Guide
              </h1>
              <p className="text-sm text-[#7d8590]">
                Zero to Hero - IIIT Hyderabad
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative mt-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7d8590]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search commands, topics..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#010409] border border-[#30363d] rounded-md text-sm text-[#e6edf3] placeholder:text-[#484f58] focus:outline-none focus:border-[#58a6ff] focus:ring-1 focus:ring-[#58a6ff] transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="sticky top-0 z-10 bg-[#010409]/95 backdrop-blur-sm border-b border-[#21262d]">
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex gap-1 py-2">
            {[
              { id: "lessons", label: "Lessons", icon: BookOpen },
              { id: "cheatsheet", label: "Cheatsheet", icon: Zap },
              { id: "templates", label: "Templates", icon: Command },
            ].map((tab) => {
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-all duration-150",
                    activeTab === tab.id
                      ? "bg-[#21262d] text-[#e6edf3]"
                      : "text-[#7d8590] hover:text-[#e6edf3] hover:bg-[#21262d]/50",
                  )}
                >
                  <TabIcon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 py-4 pb-6">
        {/* Lessons Tab */}
        {activeTab === "lessons" && (
          <div className="space-y-2">
            {filteredLessons.length === 0 ? (
              <div className="text-center py-12 text-[#7d8590]">
                <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No lessons match &quot;{searchQuery}&quot;</p>
              </div>
            ) : (
              filteredLessons.map((lesson) => (
                <LessonCard
                  key={lesson.id}
                  lesson={lesson}
                  isExpanded={expandedLessons.includes(lesson.id)}
                  onToggle={() => toggleLesson(lesson.id)}
                />
              ))
            )}
          </div>
        )}

        {/* Cheatsheet Tab */}
        {activeTab === "cheatsheet" && (
          <div className="space-y-4">
            <div className="bg-[#3fb950]/10 border border-[#3fb950]/30 rounded-md p-4">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-[#3fb950]" />
                <span className="text-sm font-medium text-[#3fb950]">
                  Pro Tip
                </span>
              </div>
              <p className="text-sm text-[#7d8590]">
                Best practice: Use{" "}
                <strong className="text-[#e6edf3]">9 CPUs per 1 GPU</strong> for
                optimal performance.
              </p>
            </div>

            <div className="bg-[#0d1117] border border-[#21262d] rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-[#21262d]">
                <h3 className="font-semibold text-[#e6edf3]">
                  Quick Reference
                </h3>
              </div>
              <div className="divide-y divide-[#21262d]">
                {filteredQuickRef.length === 0 ? (
                  <div className="px-4 py-8 text-center text-[#7d8590]">
                    No commands match &quot;{searchQuery}&quot;
                  </div>
                ) : (
                  filteredQuickRef.map((item, idx) => (
                    <div
                      key={idx}
                      className="px-4 py-3 flex items-center gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#e6edf3]">
                          {item.task}
                        </p>
                        {item.hint && (
                          <p className="text-xs text-[#7d8590]">{item.hint}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <code className="px-2 py-1 bg-[#161b22] border border-[#21262d] rounded text-xs font-mono text-[#7d8590] max-w-50 truncate">
                          {item.cmd}
                        </code>
                        <CopyButton text={item.cmd} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Templates Tab */}
        {activeTab === "templates" && (
          <div className="space-y-4">
            <div className="bg-[#0d1117] border border-[#21262d] rounded-md overflow-hidden">
              <div className="px-4 py-3 border-b border-[#21262d] flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-[#e6edf3]">
                    Batch Job Script
                  </h3>
                  <p className="text-xs text-[#7d8590]">
                    run_job.sh - Ready to use template
                  </p>
                </div>
                <button
                  onClick={handleCopyTemplate}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                    templateCopied
                      ? "bg-[#3fb950]/10 text-[#3fb950]"
                      : "bg-[#21262d] text-[#e6edf3] hover:bg-[#30363d] active:scale-95",
                  )}
                >
                  {templateCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <div className="p-4 overflow-x-auto">
                <pre className="text-xs font-mono text-[#7d8590] leading-relaxed whitespace-pre">
                  {BATCH_TEMPLATE.split("\n").map((line, i) => (
                    <div key={i} className="flex items-start">
                      <span className="w-8 text-[#484f58] select-none text-right pr-3 shrink-0">
                        {i + 1}
                      </span>
                      <span
                        className={cn(
                          "flex-1",
                          line.startsWith("#SBATCH")
                            ? "text-[#79c0ff]"
                            : line.startsWith("#")
                              ? "text-[#7d8590]"
                              : line.startsWith("echo")
                                ? "text-[#d29922]"
                                : line.includes("=")
                                  ? "text-[#3fb950]"
                                  : "text-[#e6edf3]",
                        )}
                      >
                        {line || " "}
                      </span>
                    </div>
                  ))}
                </pre>
              </div>
            </div>

            <div className="bg-[#0d1117] border border-[#21262d] rounded-md p-4 space-y-3">
              <h4 className="font-medium text-[#e6edf3]">How to Use</h4>
              <div className="space-y-2">
                {[
                  {
                    step: 1,
                    text: "Create the script",
                    cmd: "nano run_job.sh",
                  },
                  {
                    step: 2,
                    text: "Paste the template and customize",
                    cmd: null,
                  },
                  { step: 3, text: "Submit the job", cmd: "sbatch run_job.sh" },
                ].map((item) => (
                  <div key={item.step} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-[#21262d] flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-[#7d8590]">
                        {item.step}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-[#7d8590]">{item.text}</p>
                      {item.cmd && (
                        <div className="mt-1">
                          <CommandBlock cmd={item.cmd} />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#58a6ff]/10 border border-[#58a6ff]/30 rounded-md p-4">
              <h4 className="font-medium text-[#58a6ff] mb-2">
                Key Variables to Customize
              </h4>
              <div className="space-y-2 text-sm">
                {[
                  { var: "--job-name", desc: "Name shown in queue" },
                  {
                    var: "--account",
                    desc: "Your lab account (research, irel, cvit, etc.)",
                  },
                  { var: "--gres=gpu:N", desc: "Number of GPUs needed" },
                  { var: "--time", desc: "Maximum runtime (HH:MM:SS)" },
                  { var: "MyEnv", desc: "Your conda environment name" },
                  { var: "main.py", desc: "Your training script" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <code className="px-1.5 py-0.5 bg-[#161b22] border border-[#21262d] rounded font-mono text-xs text-[#79c0ff]">
                      {item.var}
                    </code>
                    <span className="text-[#7d8590]">{item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
