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
    color: "from-blue-500 to-cyan-500",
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
    color: "from-emerald-500 to-green-500",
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
            color: "text-emerald-400",
          },
          {
            label: "mix",
            desc: "Partially used, has some free resources",
            color: "text-yellow-400",
          },
          { label: "alloc", desc: "Fully busy", color: "text-orange-400" },
          {
            label: "down/drain",
            desc: "Avoid these (broken or maintenance)",
            color: "text-rose-400",
          },
        ],
      },
    ],
  },
  {
    id: 3,
    title: "File Management & Transfer",
    icon: FolderOpen,
    color: "from-amber-500 to-orange-500",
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
    color: "from-purple-500 to-pink-500",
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
    color: "from-rose-500 to-red-500",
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
            color: "text-blue-400",
          },
          { label: "-g 1", desc: "Request 1 GPU", color: "text-emerald-400" },
          {
            label: "-p short",
            desc: "Short partition",
            color: "text-purple-400",
          },
          {
            label: "--time=2:00:00",
            desc: "Max 2 hours",
            color: "text-amber-400",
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
    color: "from-cyan-500 to-blue-500",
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
    color: "from-indigo-500 to-purple-500",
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

// Helper to parse markdown-like content (bold and code)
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
          className="px-1.5 py-0.5 bg-[#21262d] rounded text-[#e6edf3] font-mono text-xs"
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
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className={cn(
        "p-1.5 rounded-md transition-all duration-150",
        copied
          ? "text-emerald-400 bg-emerald-400/10"
          : "text-[#6e7681] hover:text-[#8b949e] active:bg-[#21262d]",
        className,
      )}
    >
      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

function CommandBlock({ cmd }: { cmd: string; desc?: string }) {
  return (
    <div className="group flex items-center gap-2 bg-[#0d1117] border border-[#21262d] rounded-lg px-3 py-2 font-mono text-sm">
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
    <div className="bg-[#161b22] border border-[#30363d] rounded-xl overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-4 py-4 flex items-center gap-4 text-left active:bg-[#1c2129] hover:bg-[#1c2129]/50 transition-colors"
      >
        <div
          className={cn(
            "w-10 h-10 rounded-lg bg-linear-to-br flex items-center justify-center",
            lesson.color,
          )}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[#6e7681] text-xs font-medium">
              Lesson {lesson.id}
            </span>
          </div>
          <h3 className="font-semibold text-[#e6edf3] truncate">
            {lesson.title}
          </h3>
        </div>
        {isExpanded ? (
          <ChevronDown className="w-5 h-5 text-[#8b949e]" />
        ) : (
          <ChevronRight className="w-5 h-5 text-[#8b949e]" />
        )}
      </button>

      {isExpanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-[#21262d] pt-4">
          <p className="text-sm text-[#8b949e]">
            <span className="text-emerald-400 font-medium">Goal:</span>{" "}
            {lesson.goal}
          </p>

          {lesson.sections.map((section, idx) => (
            <div key={idx} className="space-y-3">
              <h4 className="text-sm font-medium text-[#e6edf3]">
                {section.title}
              </h4>

              {section.content && (
                <p className="text-sm text-[#8b949e] leading-relaxed whitespace-pre-line">
                  {parseContent(section.content)}
                </p>
              )}

              {section.commands && (
                <div className="space-y-2">
                  {section.commands.map((c: Command, i: number) => (
                    <div key={i}>
                      <CommandBlock cmd={c.cmd} />
                      {c.desc && (
                        <p className="text-xs text-[#6e7681] mt-1 ml-1">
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
                        <span className="text-xs font-bold text-[#8b949e]">
                          {s.step}
                        </span>
                      </div>
                      <div className="flex-1 space-y-1">
                        <CommandBlock cmd={s.cmd} />
                        <p className="text-xs text-[#6e7681]">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section.notes && (
                <div className="bg-[#0d1117] border border-[#21262d] rounded-lg p-3 space-y-1.5">
                  {section.notes.map((n: Note, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <code className={cn("font-mono font-medium", n.color)}>
                        {n.label}
                      </code>
                      <span className="text-[#6e7681]">→</span>
                      <span className="text-[#8b949e]">{n.desc}</span>
                    </div>
                  ))}
                </div>
              )}

              {section.tip && (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                  <p className="text-xs text-amber-400">
                    💡 {parseContent(section.tip)}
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
    await navigator.clipboard.writeText(BATCH_TEMPLATE);
    setTemplateCopied(true);
    setTimeout(() => setTemplateCopied(false), 2000);
  };

  return (
    <div className="min-h-full bg-[#0d1117]">
      {/* Hero Section */}
      <div className="bg-linear-to-b from-[#161b22] to-[#0d1117] border-b border-[#21262d] px-4 py-6">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-xl bg-linear-to-br from-emerald-500 to-cyan-500 flex items-center justify-center">
              <Terminal className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#e6edf3]">
                Ada HPC Guide
              </h1>
              <p className="text-sm text-[#8b949e]">
                Zero to Hero • IIIT Hyderabad
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative mt-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6e7681]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search commands, topics..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#0d1117] border border-[#30363d] rounded-lg text-sm text-[#e6edf3] placeholder:text-[#6e7681] focus:outline-none focus:border-[#484f58] transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="sticky top-0 z-10 bg-[#0d1117]/95 backdrop-blur-xl border-b border-[#21262d]">
        <div className="max-w-2xl mx-auto px-4">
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
                    "flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150",
                    activeTab === tab.id
                      ? "bg-[#21262d] text-[#e6edf3]"
                      : "text-[#8b949e] hover:text-[#c9d1d9] active:bg-[#21262d]",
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
      <div className="max-w-2xl mx-auto px-4 py-4 pb-24">
        {/* Lessons Tab */}
        {activeTab === "lessons" && (
          <div className="space-y-3">
            {filteredLessons.length === 0 ? (
              <div className="text-center py-12 text-[#6e7681]">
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
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-medium text-emerald-400">
                  Pro Tip
                </span>
              </div>
              <p className="text-sm text-[#8b949e]">
                Best practice: Use{" "}
                <strong className="text-[#e6edf3]">9 CPUs per 1 GPU</strong> for
                optimal performance.
              </p>
            </div>

            <div className="bg-[#161b22] border border-[#30363d] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#21262d]">
                <h3 className="font-semibold text-[#e6edf3]">
                  Quick Reference
                </h3>
              </div>
              <div className="divide-y divide-[#21262d]">
                {filteredQuickRef.length === 0 ? (
                  <div className="px-4 py-8 text-center text-[#6e7681]">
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
                          <p className="text-xs text-[#6e7681]">{item.hint}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <code className="px-2 py-1 bg-[#0d1117] border border-[#21262d] rounded text-xs font-mono text-[#8b949e] max-w-50 truncate">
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
            <div className="bg-[#161b22] border border-[#30363d] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#21262d] flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-[#e6edf3]">
                    Batch Job Script
                  </h3>
                  <p className="text-xs text-[#6e7681]">
                    run_job.sh • Ready to use template
                  </p>
                </div>
                <button
                  onClick={handleCopyTemplate}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all",
                    templateCopied
                      ? "bg-emerald-500/20 text-emerald-400"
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
                <pre className="text-xs font-mono text-[#8b949e] leading-relaxed whitespace-pre">
                  {BATCH_TEMPLATE.split("\n").map((line, i) => (
                    <div key={i} className="flex">
                      <span className="w-8 text-[#484f58] select-none text-right pr-3">
                        {i + 1}
                      </span>
                      <span
                        className={cn(
                          line.startsWith("#SBATCH")
                            ? "text-cyan-400"
                            : line.startsWith("#")
                              ? "text-[#6e7681]"
                              : line.startsWith("echo")
                                ? "text-amber-400"
                                : line.includes("=")
                                  ? "text-emerald-400"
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

            <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-4 space-y-3">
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
                      <span className="text-xs font-bold text-[#8b949e]">
                        {item.step}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-[#8b949e]">{item.text}</p>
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

            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
              <h4 className="font-medium text-blue-400 mb-2">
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
                    <code className="px-1.5 py-0.5 bg-[#21262d] rounded font-mono text-xs text-blue-300">
                      {item.var}
                    </code>
                    <span className="text-[#8b949e]">{item.desc}</span>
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
