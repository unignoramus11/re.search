"""
Post Ada User Guide to Beginner Tooltips Community
Run from backend directory: python -m backend.post_ada_guide
"""

from sqlmodel import Session, select
from .database import engine
from .models import Community, Discussion, User
import json
from datetime import datetime

# Ada User Guide Content - formatted for the community with improved styling
ADA_GUIDE_CONTENT = """<div style="font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.8; color: #e5e7eb; max-width: 1200px; margin: 0 auto;">

<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 16px; margin: 20px 0; box-shadow: 0 10px 25px rgba(0,0,0,0.4); text-align: center;">
<h1 style="margin: 0 0 15px 0; font-size: 2.5em; color: white; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">🖥️ Ada HPC Cluster</h1>
<p style="margin: 0; font-size: 18px; color: rgba(255,255,255,0.95); font-weight: 300;">Complete Beginner's Guide to IIIT's High-Performance Computing Cluster</p>
</div>

<!-- Table of Contents -->
<div style="background: rgba(59, 130, 246, 0.1); border: 2px solid #3b82f6; border-radius: 12px; padding: 25px; margin: 25px 0;">
<h2 style="margin: 0 0 20px 0; color: #60a5fa; font-size: 1.5em;">📑 Table of Contents</h2>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px;">
<a href="#overview" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px; transition: all 0.3s;">📋 Overview</a>
<a href="#getting-started" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">🔐 Getting Started</a>
<a href="#file-systems" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">📁 File Systems</a>
<a href="#slurm-basics" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">🚀 SLURM Basics</a>
<a href="#partitions" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">⚙️ Partitions & QoS</a>
<a href="#job-submission" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">📤 Job Submission</a>
<a href="#python-setup" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">🐍 Python Setup</a>
<a href="#gpu-usage" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">🎮 GPU Usage</a>
<a href="#modules" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">📦 Software Modules</a>
<a href="#policies" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">⚠️ Policies</a>
<a href="#jupyter" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">📓 Jupyter/VSCode</a>
<a href="#help" style="color: #93c5fd; text-decoration: none; padding: 8px; background: rgba(59, 130, 246, 0.1); border-radius: 6px;">📞 Getting Help</a>
</div>
</div>

<div id="overview"></div>

## 📋 Overview

<div style="background: rgba(16, 185, 129, 0.1); border-left: 4px solid #10b981; padding: 15px; border-radius: 8px; margin: 15px 0;">

**Ada cluster specifications:**

- 🖥️ **92 Boston SYS-7048GR-TR nodes**
- ⚡ **Dual Intel Xeon E5-2640 v4 processors** (40 virtual cores per node)
- 💾 **128 GB DDR4 ECC RAM** @ 2400MT/s
- 🎮 **Nvidia GeForce GTX 1080 Ti or RTX 2080 Ti GPUs** (4 GPUs per node)
- 📊 **Peak Performance**: 70.66 TFLOPS (CPU) + 4588 TFLOPS (FP32 GPU)
- 💿 **Storage**: 1.8 TB local scratch + 960 GB SSD scratch per node
- 🐧 **Operating System**: Ubuntu 18.04 LTS
- 🔧 **Scheduler**: SLURM (Simple Linux Utility for Resource Management)
- 🌐 **Network**: Gigabit Ethernet interconnect

</div>

---

## 🔐 Getting Started

<div style="background: rgba(59, 130, 246, 0.1); border: 2px solid #3b82f6; padding: 20px; border-radius: 10px; margin: 20px 0;">

### 1️⃣ Apply for an Account

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; margin: 10px 0;">

**Send an email to:** `hpc.admin@iiit.ac.in`

**Include the following details:**
- ✅ Name
- ✅ Roll Number / Employee ID
- ✅ Research Center
- ✅ Faculty Advisor
- ✅ Preferred Login ID

</div>

<div style="background: rgba(249, 115, 22, 0.15); padding: 12px; border-radius: 8px; margin: 10px 0; border-left: 4px solid #f97316;">
<strong>🎓 For CVIT accounts:</strong> Fill <a href="https://forms.gle/L4XdmyHvYQidQged9" style="color: #60a5fa; text-decoration: underline;">this form</a> or watch <a href="https://www.youtube.com/watch?v=U3_pPJgs2Fg" style="color: #60a5fa; text-decoration: underline;">this tutorial video</a>
<br><br>
⚠️ <strong>Important:</strong> Strict actions will be taken if you request a CVIT account without being affiliated to any CVIT faculty.
</div>

### 2️⃣ Accessing Ada

<div style="background: rgba(0,0,0,0.4); padding: 15px; border-radius: 8px; margin: 10px 0;">

**From IIIT LAN** or via **<a href="https://vpn.iiit.ac.in/" style="color: #60a5fa;">IIIT VPN</a>**:

```bash
ssh -X username@ada.iiit.ac.in
```

<em style="color: #9ca3af;">Replace 'username' with your Ada username</em>

</div>

### 3️⃣ Change Initial Password

<div style="background: rgba(239, 68, 68, 0.1); padding: 12px; border-radius: 8px; margin: 10px 0; border-left: 4px solid #ef4444;">

When you first log in:
1. Enter your **initial password** when prompted
2. In `(current) UNIX password:` → enter initial password
3. In `New password:` → enter your new password
4. In `Retype new password:` → confirm new password

⚠️ **Policy:** Change password every **6 months**. You'll receive alerts 1 month before expiration.

</div>

</div>

---

## 📁 File System & Storage

<div style="background: rgba(168, 85, 247, 0.1); border: 2px solid #a855f7; padding: 20px; border-radius: 10px; margin: 20px 0;">

### Storage Locations

<table style="width: 100%; border-collapse: collapse; margin: 15px 0; background: rgba(0,0,0,0.3); border-radius: 8px; overflow: hidden;">
<thead style="background: rgba(139, 92, 246, 0.3);">
<tr>
<th style="padding: 12px; text-align: left; border-bottom: 2px solid #8b5cf6;">Directory</th>
<th style="padding: 12px; text-align: left; border-bottom: 2px solid #8b5cf6;">Purpose</th>
<th style="padding: 12px; text-align: left; border-bottom: 2px solid #8b5cf6;">Quota</th>
<th style="padding: 12px; text-align: left; border-bottom: 2px solid #8b5cf6;">Backup</th>
</tr>
</thead>
<tbody>
<tr style="border-bottom: 1px solid rgba(139, 92, 246, 0.2);">
<td style="padding: 12px;"><code style="background: rgba(0,0,0,0.5); padding: 4px 8px; border-radius: 4px; color: #a78bfa;">/home/username</code></td>
<td style="padding: 12px;">Personal files, scripts</td>
<td style="padding: 12px;">50 GB (soft), 55 GB (hard)</td>
<td style="padding: 12px;">✅ Daily</td>
</tr>
<tr style="border-bottom: 1px solid rgba(139, 92, 246, 0.2);">
<td style="padding: 12px;"><code style="background: rgba(0,0,0,0.5); padding: 4px 8px; border-radius: 4px; color: #a78bfa;">/share1/username</code></td>
<td style="padding: 12px;">Datasets, shared files</td>
<td style="padding: 12px;">500 GB (soft), 550 GB (hard)</td>
<td style="padding: 12px;">✅ Daily</td>
</tr>
<tr style="border-bottom: 1px solid rgba(139, 92, 246, 0.2);">
<td style="padding: 12px;"><code style="background: rgba(0,0,0,0.5); padding: 4px 8px; border-radius: 4px; color: #a78bfa;">/scratch</code></td>
<td style="padding: 12px;">Temporary job data</td>
<td style="padding: 12px;">No limit</td>
<td style="padding: 12px;">❌ None</td>
</tr>
<tr>
<td style="padding: 12px;"><code style="background: rgba(0,0,0,0.5); padding: 4px 8px; border-radius: 4px; color: #a78bfa;">/ssd_scratch</code></td>
<td style="padding: 12px;">High-speed temporary storage</td>
<td style="padding: 12px;">No limit</td>
<td style="padding: 12px;">❌ None</td>
</tr>
</tbody>
</table>

<div style="background: rgba(245, 158, 11, 0.15); padding: 12px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #f59e0b;">
<strong>⚠️ Important Notes:</strong>
<ul style="margin: 10px 0; padding-left: 20px;">
<li><strong>/scratch</strong> files are deleted after <strong>30 days</strong></li>
<li><strong>/ssd_scratch</strong> is cleared after job completion</li>
<li>Always move important results to <strong>/home</strong> or <strong>/share1</strong></li>
</ul>
</div>

### Check Your Quota

```bash
quota -s              # Check /home quota
lfs quota -h /share1  # Check /share1 quota
```

</div>

---

## 🚀 Running Jobs with SLURM

<div style="background: rgba(6, 182, 212, 0.1); border: 2px solid #06b6d4; padding: 20px; border-radius: 10px; margin: 20px 0;">

### Basic SLURM Commands

<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px; margin: 15px 0;">

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; border-left: 4px solid #06b6d4;">
<code style="color: #22d3ee; font-size: 14px;">sinfo</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">View partition and node status</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; border-left: 4px solid #06b6d4;">
<code style="color: #22d3ee; font-size: 14px;">squeue</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">View all jobs in queue</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; border-left: 4px solid #06b6d4;">
<code style="color: #22d3ee; font-size: 14px;">squeue -u $USER</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">View your jobs only</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; border-left: 4px solid #06b6d4;">
<code style="color: #22d3ee; font-size: 14px;">sbatch job.sh</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">Submit a batch job</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; border-left: 4px solid #06b6d4;">
<code style="color: #22d3ee; font-size: 14px;">scancel JOBID</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">Cancel a specific job</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; border-left: 4px solid #06b6d4;">
<code style="color: #22d3ee; font-size: 14px;">scontrol show job JOBID</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">Get detailed job info</p>
</div>

</div>

### Sample SLURM Script

<div style="background: rgba(0,0,0,0.5); padding: 20px; border-radius: 8px; margin: 15px 0; border: 1px solid #374151;">

```bash
#!/bin/bash
#SBATCH -A research_center      # Account/research center
#SBATCH -n 10                    # Number of CPU cores
#SBATCH --gres=gpu:2             # Number of GPUs (max 4 per node)
#SBATCH --mem-per-cpu=2G         # Memory per CPU core
#SBATCH --time=4-00:00:00        # Time limit (days-hours:minutes:seconds)
#SBATCH --mail-type=END          # Email when job ends
#SBATCH --mail-user=your@email.com
#SBATCH --output=job_%j.out      # Output file (%j = job ID)

# Load required modules
module load python/3.8
module load cuda/11.3

# Activate virtual environment
source ~/myenv/bin/activate

# Run your program
python train_model.py --epochs 100 --batch-size 32
```

</div>

<div style="background: rgba(16, 185, 129, 0.15); padding: 12px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #10b981;">
<strong>💡 Pro Tips:</strong>
<ul style="margin: 10px 0; padding-left: 20px;">
<li>Always specify <code>--mem-per-cpu</code> to avoid memory issues</li>
<li>Use <code>--gres=gpu:X</code> where X ≤ 4 GPUs per node</li>
<li>Max time limit is <strong>7 days</strong> (168 hours)</li>
<li>Request only resources you actually need</li>
</ul>
</div>

### Interactive Jobs

<div style="background: rgba(0,0,0,0.5); padding: 15px; border-radius: 8px; margin: 15px 0; border: 1px solid #374151;">

```bash
# Request interactive session with 1 GPU
srun -A research_center --gres=gpu:1 --mem-per-cpu=2G --time=2:00:00 --pty bash

# Run commands interactively
nvidia-smi
python your_script.py
```

</div>

</div>

---

## 🐍 Python Environment Setup

<div style="background: rgba(34, 197, 94, 0.1); border: 2px solid #22c55e; padding: 20px; border-radius: 10px; margin: 20px 0;">

### Option 1: Conda/Miniconda (Recommended)

<div style="background: rgba(0,0,0,0.4); padding: 15px; border-radius: 8px; margin: 15px 0;">

```bash
# Download Miniconda
wget https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh

# Install
bash Miniconda3-latest-Linux-x86_64.sh

# Create environment
conda create -n myenv python=3.8

# Activate
conda activate myenv

# Install packages
conda install pytorch torchvision cudatoolkit=11.3 -c pytorch
```

</div>

### Option 2: Virtual Environment

<div style="background: rgba(0,0,0,0.4); padding: 15px; border-radius: 8px; margin: 15px 0;">

```bash
# Load Python module
module load python/3.8

# Create virtual environment
python -m venv ~/myenv

# Activate
source ~/myenv/bin/activate

# Install packages
pip install torch torchvision numpy pandas
```

</div>

</div>

---

## 🎮 GPU Usage Guide

<div style="background: rgba(236, 72, 153, 0.1); border: 2px solid #ec4899; padding: 20px; border-radius: 10px; margin: 20px 0;">

### Check GPU Availability

```bash
sinfo --Format=NodeList,Gres,GresUsed  # See GPU allocation
nvidia-smi                              # Check GPU status on compute node
```

### GPU Job Script Example

<div style="background: rgba(0,0,0,0.5); padding: 20px; border-radius: 8px; margin: 15px 0; border: 1px solid #374151;">

```bash
#!/bin/bash
#SBATCH --gres=gpu:4     # Request all 4 GPUs
#SBATCH -A cvit
#SBATCH -n 20
#SBATCH --mem-per-cpu=3G
#SBATCH --time=2-00:00:00

module load cuda/11.3

# Check GPU visibility
nvidia-smi

# Run multi-GPU training
python -m torch.distributed.launch --nproc_per_node=4 train.py
```

</div>

<div style="background: rgba(239, 68, 68, 0.15); padding: 12px; border-radius: 8px; margin: 15px 0; border-left: 4px solid #ef4444;">
<strong>⚠️ GPU Best Practices:</strong>
<ul style="margin: 10px 0; padding-left: 20px;">
<li>Monitor GPU usage: <code>watch -n 1 nvidia-smi</code></li>
<li>Don't leave GPUs idle - cancel jobs if not using them</li>
<li>Use <code>CUDA_VISIBLE_DEVICES</code> to control GPU access</li>
<li>Clean up GPU memory after jobs: <code>pkill -9 python</code></li>
</ul>
</div>

</div>

---

## 📦 Software & Modules

<div style="background: rgba(251, 146, 60, 0.1); border: 2px solid #fb923c; padding: 20px; border-radius: 10px; margin: 20px 0;">

### Module System Commands

<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 15px 0;">

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px;">
<code style="color: #fb923c;">module avail</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">List available modules</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px;">
<code style="color: #fb923c;">module load cuda/11.3</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">Load a specific module</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px;">
<code style="color: #fb923c;">module list</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">Show loaded modules</p>
</div>

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px;">
<code style="color: #fb923c;">module unload cuda</code>
<p style="margin: 8px 0 0 0; color: #d1d5db; font-size: 13px;">Unload a module</p>
</div>

</div>

### Available Software

<div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; margin: 15px 0;">

- **Compilers**: GCC, Intel, NVCC
- **Libraries**: OpenMPI, Intel MKL, cuDNN
- **Tools**: Git, Vim, Tmux
- **Languages**: Python 2.7/3.x, R, Julia
- **ML Frameworks**: PyTorch, TensorFlow, JAX
- **CUDA**: 10.2, 11.0, 11.3, 11.8

</div>

</div>

---

## ⚠️ Usage Policies

<div style="background: rgba(239, 68, 68, 0.1); border: 2px solid #ef4444; padding: 20px; border-radius: 10px; margin: 20px 0;">

<div style="background: rgba(220, 38, 38, 0.2); padding: 15px; border-radius: 8px; margin: 15px 0;">

### ❌ STRICTLY PROHIBITED

<ul style="margin: 10px 0; padding-left: 20px; color: #fca5a5;">
<li><strong>DO NOT run jobs on login node</strong> - Use SLURM!</li>
<li><strong>DO NOT mine cryptocurrency</strong> - Immediate account termination</li>
<li><strong>DO NOT share your credentials</strong> with anyone</li>
<li><strong>DO NOT use Ada for personal/commercial projects</strong></li>
<li><strong>DO NOT hog resources</strong> - Be considerate of others</li>
</ul>

</div>

<div style="background: rgba(34, 197, 94, 0.2); padding: 15px; border-radius: 8px; margin: 15px 0;">

### ✅ GOOD PRACTICES

<ul style="margin: 10px 0; padding-left: 20px; color: #86efac;">
<li>Submit jobs via SLURM batch scripts</li>
<li>Request only resources you need</li>
<li>Clean up /scratch regularly</li>
<li>Monitor your quota usage</li>
<li>Use descriptive job names</li>
<li>Set email notifications for long jobs</li>
</ul>

</div>

</div>

---

## 📞 Getting Help

<div style="background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%); padding: 20px; border-radius: 12px; margin: 20px 0; box-shadow: 0 4px 6px rgba(0,0,0,0.3);">

<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">

<div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 8px; text-align: center;">
<h3 style="margin: 0 0 10px 0; color: white;">📧 Email Support</h3>
<a href="mailto:hpc.admin@iiit.ac.in" style="color: #93c5fd; text-decoration: underline;">hpc.admin@iiit.ac.in</a>
</div>

<div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 8px; text-align: center;">
<h3 style="margin: 0 0 10px 0; color: white;">📚 Documentation</h3>
<a href="https://hpc.iiit.ac.in/wiki/" style="color: #93c5fd; text-decoration: underline;">HPC Wiki</a>
</div>

<div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 8px; text-align: center;">
<h3 style="margin: 0 0 10px 0; color: white;">💬 Community</h3>
<p style="margin: 0; color: white;">Ask on this forum!</p>
</div>

</div>

</div>

<div style="background: rgba(16, 185, 129, 0.15); padding: 20px; border-radius: 12px; margin: 20px 0; border: 2px solid #10b981; text-align: center;">
<h2 style="margin: 0 0 10px 0; color: #10b981;">🚀 Ready to Start Computing!</h2>
<p style="margin: 0; font-size: 16px; color: #d1d5db;">Remember: With great computing power comes great responsibility. Happy researching!</p>
</div>

</div>"""

---

## 📁 File Systems

| Space | Purpose | Quota | Backup | Deletion Policy |
|-------|---------|-------|--------|-----------------|
| **/home** | Software, code, small files | 25 GB | ✅ Yes | None |
| **/share1** | Long-term storage | 100 GB (6 TB for CVIT) | ❌ No | None |
| **/share3** | CVIT long-term storage | 50-200 GB | ❌ No | None |
| **/scratch** | Temporary large files | No limit | ❌ No | 7 days |
| **/ssd_scratch** | Fast I/O temporary storage | 960 GB | ❌ No | 7 days |

### Moving Files

**To Ada:**
```bash
scp -r local_dir username@ada.iiit.ac.in:
# or
rsync -avz local_dir username@ada.iiit.ac.in:
```

**From Ada:**
```bash
scp -r username@ada.iiit.ac.in:remote_dir .
# or
rsync -avz username@ada.iiit.ac.in:remote_dir .
```

---

## ⚙️ Job Submission

### Interactive Jobs (for testing/debugging)

```bash
# Request 10 CPUs, 1 GPU, long partition
sinteractive -c 10 -p long -A research -g 1

# CVIT account with specific resources
srun --pty --partition=long -A $USER \\
  --gres=gpu:1 --mem-per-cpu=2G -c 10 bash -l
```

**Note**: Interactive jobs have a **6-hour max time limit**.

### Batch Jobs (for long-running tasks)

Create a script (e.g., `batch_job.sh`):

```bash
#!/bin/bash
#SBATCH -A research
#SBATCH --qos=medium
#SBATCH -n 10
#SBATCH --gres=gpu:1
#SBATCH --mem-per-cpu=2G
#SBATCH --time=4-00:00:00
#SBATCH --output=output.txt

module load u18/cuda/10.1
module load u18/cudnn/7-cuda-10.1

python your_script.py
```

Submit with:
```bash
sbatch batch_job.sh
```

---

## 🎯 SLURM Quick Reference

| Command | Purpose | Example |
|---------|---------|---------|
| `sbatch` | Submit batch job | `sbatch job.sh` |
| `squeue` | View your jobs | `squeue -u $USER` |
| `scancel` | Cancel job | `scancel <job_id>` |
| `sacct` | Job statistics | `sacct -j <job_id>` |
| `sinfo` | Node/partition info | `sinfo -a` |

---

## 📦 Environment Modules

### Managing Modules

```bash
# List loaded modules
module list

# List available modules
module avail

# Load a module
module load u18/cuda/11.6

# Unload a module
module unload u18/cuda/11.6

# See module details
module disp u18/cuda/11.6
```

### Popular Modules

- **CUDA**: `u18/cuda/10.0`, `u18/cuda/11.6`
- **cuDNN**: `u18/cudnn/7-cuda-10.0`, `u18/cudnn/8.4.0-cuda-11.6`
- **Python**: `u18/python/3.10.2`, `u18/python/3.11.2`
- **PyTorch/TensorFlow**: Install in your home via pip/conda
- **GROMACS**: `u18/gromacs/2022`
- **NAMD**: `u18/namd/2.14`

---

## 🚨 Common Issues & Solutions

### Job Pending?

Check with:
```bash
squeue -u $USER
```

Common reasons:
- `Priority` - Waiting in queue
- `Resources` - Not enough free resources
- `QOSMaxJobsLimit` - Too many jobs running
- `AssocGrpGRES` - Group resource limit exceeded

### GPU:CPU Ratio

**CVIT users**: Maintain 1:10 GPU:CPU ratio
```bash
# ✅ Correct: 1 GPU, 10 CPUs
srun --gres=gpu:1 -c 10 ...

# ✅ Correct: 2 GPUs, 20 CPUs
srun --gres=gpu:2 -c 20 ...
```

---

## 💡 Pro Tips

1. **Use rsync** instead of scp for large transfers (it can resume)
2. **Add `flush=True`** to Python print statements for real-time logs
3. **Monitor output** with `tail -f output.txt`
4. **Check GPU usage** inside jobs with `nvidia-smi`
5. **Clean up /scratch** regularly (7-day auto-deletion)
6. **Use /ssd_scratch** for jobs needing fast I/O

---

## 🔬 Using JupyterLab/TensorBoard

1. Start Jupyter in your job:
   ```bash
   jupyter lab --no-browser --port=8888
   ```

2. On your local machine:
   ```bash
   ssh -L 8888:localhost:8888 \\
     -J username@ada.iiit.ac.in username@gnodeXX
   ```

3. Open `localhost:8888` in your browser

---

## 📞 Getting Help

- **Email**: hpc.admin@iiit.ac.in
- **CVIT Admin**: cvit-sudo@googlegroups.com
- **Documentation**: [HPC Wiki](https://hpc.iiit.ac.in/wiki/)
- **Tutorial Video**: [YouTube](https://www.youtube.com/watch?v=U3_pPJgs2Fg)

---

## ⚠️ Important Policies

- **Change password** every 6 months
- **No account sharing** (3-day to 1-week suspension)
- **Backups**: Only /home is backed up (3-month retention)
- **Unlicensed software** installation is prohibited
- **Inactive accounts** (6+ months) will be locked

---

**Happy Computing! 🚀**

*Last updated from official Ada User Guide - January 2026*
"""


def create_beginner_tooltips_community(session: Session) -> Community:
    """Create Beginner Tooltips community if it doesn't exist"""
    
    # Check if community already exists
    existing = session.exec(
        select(Community).where(Community.name == "BeginnerTooltips")
    ).first()
    
    if existing:
        print(f"✅ Community 'BeginnerTooltips' already exists (ID: {existing.id})")
        return existing
    
    # Create new community
    community = Community(
        name="BeginnerTooltips",
        display_name="Beginner Tooltips",
        description="📚 Easy guides and tutorials for beginners. Start your research journey here with step-by-step walkthroughs, tips, and helpful resources.",
        research_field="General",
        icon_url="https://img.icons8.com/?size=100&id=82461&format=png&color=000000",
        member_count=0,
        tags=json.dumps(["Tutorials", "Beginners", "HowTo", "Guide"]),
        color="#10b981"  # Green color
    )
    
    session.add(community)
    session.commit()
    session.refresh(community)
    
    print(f"✅ Created community 'BeginnerTooltips' (ID: {community.id})")
    return community


def post_ada_guide(session: Session):
    """Post the Ada User Guide to Beginner Tooltips community"""
    
    # Get or create community
    community = create_beginner_tooltips_community(session)
    
    # Get a default user (admin or first user)
    user = session.exec(
        select(User).where(User.role.in_(["super_admin", "admin"]))
    ).first()
    
    if not user:
        # Fallback to first user
        user = session.exec(select(User)).first()
    
    if not user:
        print("❌ Error: No users found in database. Please seed users first.")
        return
    
    # Check if post already exists
    existing_post = session.exec(
        select(Discussion)
        .where(Discussion.community_id == community.id)
        .where(Discussion.title.contains("Ada HPC Cluster"))
    ).first()
    
    if existing_post:
        print(f"⚠️  Ada guide post already exists (ID: {existing_post.id})")
        print("   Updating content...")
        existing_post.content = ADA_GUIDE_CONTENT
        existing_post.updated_at = datetime.utcnow()
        session.add(existing_post)
        session.commit()
        print(f"✅ Updated Ada guide post (ID: {existing_post.id})")
        return
    
    # Create new discussion post
    
    discussion = Discussion(
        title="🖥️ Ada HPC Cluster - Complete Beginner's Guide",
        content=ADA_GUIDE_CONTENT,
        discussion_type="general",
        author_id=user.id,
        community_id=community.id,
        is_pinned=True,  # Pin this important guide
        upvotes=0,
        downvotes=0,
        views=0,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    
    session.add(discussion)
    session.commit()
    session.refresh(discussion)
    
    print(f"✅ Posted Ada User Guide (Discussion ID: {discussion.id})")
    print(f"   Community: {community.display_name}")
    print(f"   Author: {user.username}")
    print(f"   Status: Pinned")


if __name__ == "__main__":
    print("=" * 60)
    print("📝 Posting Ada User Guide to Beginner Tooltips Community")
    print("=" * 60)
    
    with Session(engine) as session:
        post_ada_guide(session)
    
    print("\n" + "=" * 60)
    print("✅ Done! Check the community at /community/h/BeginnerTooltips")
    print("=" * 60)
