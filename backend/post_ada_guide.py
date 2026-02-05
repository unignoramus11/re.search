"""
Post Ada User Guide to Beginner Tooltips Community
Run from backend directory: python -m backend.post_ada_guide
"""

from sqlmodel import Session, select
from .database import engine
from .models import Community, Discussion, User
import json
from datetime import datetime

# Ada User Guide Content - Clean markdown matching app theme
ADA_GUIDE_CONTENT = """
# Ada HPC Cluster - Complete Beginner's Guide

Welcome to IIIT Hyderabad's High-Performance Computing cluster. This guide will help you get started from zero.

---

## Overview

**Ada** is IIIT Hyderabad's primary HPC cluster for research computing.

### Cluster Specifications

| Component | Specification |
|-----------|--------------|
| Nodes | 92 Boston SYS-7048GR-TR nodes |
| CPUs | Dual Intel Xeon E5-2640 v4 (40 cores/node) |
| RAM | 128 GB DDR4 ECC @ 2400MT/s |
| GPUs | 4x GTX 1080 Ti or RTX 2080 Ti per node |
| Storage | 1.8 TB scratch + 960 GB SSD per node |
| OS | Ubuntu 18.04 LTS |
| Scheduler | SLURM |

**Peak Performance:** 70.66 TFLOPS (CPU) + 4588 TFLOPS (GPU FP32)

---

## Getting Started

### 1. Apply for an Account

Send an email to `hpc.admin@iiit.ac.in` with:

- Your **Name**
- **Roll Number** / Employee ID
- **Research Center**
- **Faculty Advisor**
- Preferred **Login ID**

> **CVIT Users:** Fill out [this form](https://forms.gle/L4XdmyHvYQidQged9) or watch [this tutorial](https://www.youtube.com/watch?v=U3_pPJgs2Fg)

### 2. Accessing Ada

Connect via SSH from IIIT LAN or [VPN](https://vpn.iiit.ac.in/):

```bash
ssh -X username@ada.iiit.ac.in
```

For unstable connections, use `mosh`:

```bash
mosh username@ada.iiit.ac.in
```

### 3. Change Your Password

On first login, you'll be prompted to change your password:

1. Enter initial password when prompted
2. Enter new password
3. Confirm new password

> **Policy:** Change your password every 6 months. You'll receive alerts 1 month before expiration.

---

## File Systems & Storage

### Storage Locations

| Directory | Purpose | Quota | Backup |
|-----------|---------|-------|--------|
| `/home/username` | Personal files, scripts | 50 GB | Daily |
| `/share1/username` | Datasets, shared files | 500 GB | Daily |
| `/scratch` | Temporary job data | Unlimited | None |
| `/ssd_scratch` | High-speed temp storage | Unlimited | None |

> **Warning:** Files in `/scratch` are deleted after **30 days**. `/ssd_scratch` is cleared after job completion. Always save important results to `/home` or `/share1`.

### Check Your Quota

```bash
quota -s              # Check /home quota
lfs quota -h /share1  # Check /share1 quota
```

---

## Running Jobs with SLURM

**Never run compute jobs on the login node.** Always use SLURM.

### Essential Commands

| Command | Description |
|---------|-------------|
| `sinfo` | View partition and node status |
| `squeue` | View all jobs in queue |
| `squeue -u $USER` | View your jobs only |
| `sbatch job.sh` | Submit a batch job |
| `scancel JOBID` | Cancel a job |
| `scontrol show job JOBID` | Get detailed job info |

### Interactive Sessions

For testing and debugging:

```bash
srun -A research_center --gres=gpu:1 --mem-per-cpu=2G --time=2:00:00 --pty bash
```

### Sample Batch Script

Create a file `job.sh`:

```bash
#!/bin/bash
#SBATCH -A research_center      # Your research center
#SBATCH -n 10                    # Number of CPU cores
#SBATCH --gres=gpu:2             # Number of GPUs (max 4)
#SBATCH --mem-per-cpu=2G         # Memory per CPU core
#SBATCH --time=4-00:00:00        # Time limit (D-HH:MM:SS)
#SBATCH --mail-type=END          # Email when job ends
#SBATCH --mail-user=your@email
#SBATCH --output=job_%j.out      # Output file (%j = job ID)

# Load modules
module load cuda/11.3

# Activate environment
source ~/myenv/bin/activate

# Run your code
python train.py --epochs 100
```

Submit with:

```bash
sbatch job.sh
```

---

## Python Environment Setup

### Option 1: Conda (Recommended)

```bash
# Download and install Miniconda
wget https://repo.anaconda.com/miniconda/Miniconda3-latest-Linux-x86_64.sh
bash Miniconda3-latest-Linux-x86_64.sh

# Create environment
conda create -n myenv python=3.10
conda activate myenv

# Install packages
conda install pytorch torchvision pytorch-cuda=11.8 -c pytorch -c nvidia
```

### Option 2: Virtual Environment

```bash
module load python/3.10
python -m venv ~/myenv
source ~/myenv/bin/activate
pip install torch torchvision numpy pandas
```

---

## GPU Usage

### Check GPU Availability

```bash
sinfo --Format=NodeList,Gres,GresUsed
```

### GPU Job Example

```bash
#!/bin/bash
#SBATCH --gres=gpu:4        # Request all 4 GPUs
#SBATCH -A cvit
#SBATCH -n 20
#SBATCH --mem-per-cpu=3G
#SBATCH --time=2-00:00:00

module load cuda/11.3

# Check GPUs
nvidia-smi

# Multi-GPU training
python -m torch.distributed.launch --nproc_per_node=4 train.py
```

### Best Practices

- Monitor GPU usage with `watch -n 1 nvidia-smi`
- Don't leave GPUs idle - cancel unused jobs
- Use `CUDA_VISIBLE_DEVICES` to control GPU access
- **CVIT users:** Maintain 1:10 GPU:CPU ratio

---

## Software Modules

### Managing Modules

```bash
module avail           # List available modules
module load cuda/11.3  # Load a module
module list            # Show loaded modules
module unload cuda     # Unload a module
```

### Common Modules

| Category | Modules |
|----------|---------|
| CUDA | `cuda/10.2`, `cuda/11.0`, `cuda/11.3`, `cuda/11.8` |
| Python | `python/3.8`, `python/3.10`, `python/3.11` |
| Compilers | GCC, Intel, NVCC |
| Libraries | OpenMPI, Intel MKL, cuDNN |

---

## Jupyter & Remote Development

### Running JupyterLab

1. Start Jupyter in your job:

```bash
jupyter lab --no-browser --port=8888
```

2. On your local machine, create an SSH tunnel:

```bash
ssh -L 8888:localhost:8888 -J username@ada.iiit.ac.in username@gnodeXX
```

3. Open `localhost:8888` in your browser

---

## Important Policies

### Do NOT:

- Run jobs on the login node
- Mine cryptocurrency (immediate termination)
- Share your credentials
- Hog resources unnecessarily

### Do:

- Submit jobs via SLURM
- Request only resources you need
- Clean up `/scratch` regularly
- Set email notifications for long jobs

---

## Troubleshooting

### Job Stuck in Queue?

Check with `squeue -u $USER`. Common reasons:

| Status | Meaning |
|--------|---------|
| `Priority` | Waiting in queue |
| `Resources` | Not enough free resources |
| `QOSMaxJobsLimit` | Too many jobs running |
| `AssocGrpGRES` | Group resource limit exceeded |

### GPU:CPU Ratio (CVIT)

CVIT users must maintain 1:10 GPU:CPU ratio:

```bash
# Correct: 1 GPU, 10 CPUs
srun --gres=gpu:1 -c 10 ...

# Correct: 2 GPUs, 20 CPUs
srun --gres=gpu:2 -c 20 ...
```

---

## Getting Help

- **Email:** hpc.admin@iiit.ac.in
- **CVIT Admin:** cvit-sudo@googlegroups.com
- **Documentation:** [HPC Wiki](https://hpc.iiit.ac.in/wiki/)
- **Tutorial Video:** [YouTube](https://www.youtube.com/watch?v=U3_pPJgs2Fg)

---

## Quick Reference

### File Transfer

```bash
# Upload to Ada
scp -r local_folder username@ada.iiit.ac.in:~/

# Download from Ada
scp -r username@ada.iiit.ac.in:~/remote_folder ./

# For large transfers (resumable)
rsync -avz --progress local_folder username@ada.iiit.ac.in:~/
```

### Pro Tips

1. Use `rsync` instead of `scp` for large transfers (it can resume)
2. Add `flush=True` to Python print statements for real-time logs
3. Monitor output with `tail -f output.txt`
4. Use `/ssd_scratch` for jobs needing fast I/O
5. Set up SSH keys to avoid typing password repeatedly

---

Happy Computing!
"""


def create_beginner_tooltips_community(session: Session) -> Community:
    """Create Beginner Tooltips community if it doesn't exist"""

    # Check if community already exists
    existing = session.exec(
        select(Community).where(Community.name == "BeginnerTooltips")
    ).first()

    if existing:
        print(
            f"Community 'BeginnerTooltips' already exists (ID: {existing.id})")
        return existing

    # Create new community
    community = Community(
        name="BeginnerTooltips",
        display_name="Beginner Tooltips",
        description="Easy guides and tutorials for beginners. Start your research journey here with step-by-step walkthroughs, tips, and helpful resources.",
        research_field="General",
        icon_url="https://img.icons8.com/?size=100&id=82461&format=png&color=000000",
        member_count=0,
        tags=json.dumps(["Tutorials", "Beginners", "HowTo", "Guide"]),
        color="#10b981"  # Green color
    )

    session.add(community)
    session.commit()
    session.refresh(community)

    print(f"Created community 'BeginnerTooltips' (ID: {community.id})")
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
        print("Error: No users found in database. Please seed users first.")
        return

    # Check if post already exists
    existing_post = session.exec(
        select(Discussion)
        .where(Discussion.community_id == community.id)
        .where(Discussion.title.contains("Ada HPC Cluster"))
    ).first()

    if existing_post:
        print(f"Ada guide post already exists (ID: {existing_post.id})")
        print("Updating content...")
        existing_post.content = ADA_GUIDE_CONTENT
        existing_post.updated_at = datetime.utcnow()
        session.add(existing_post)
        session.commit()
        print(f"Updated Ada guide post (ID: {existing_post.id})")
        return

    # Create new discussion post
    discussion = Discussion(
        title="Ada HPC Cluster - Complete Beginner's Guide",
        content=ADA_GUIDE_CONTENT,
        discussion_type="general",
        author_id=user.id,
        community_id=community.id,
        is_pinned=True,
        upvotes=0,
        downvotes=0,
        views=0,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )

    session.add(discussion)
    session.commit()
    session.refresh(discussion)

    print(f"Posted Ada User Guide (Discussion ID: {discussion.id})")
    print(f"  Community: {community.display_name}")
    print(f"  Author: {user.username}")
    print(f"  Status: Pinned")


if __name__ == "__main__":
    print("=" * 60)
    print("Posting Ada User Guide to Beginner Tooltips Community")
    print("=" * 60)

    with Session(engine) as session:
        post_ada_guide(session)

    print("\n" + "=" * 60)
    print("Done! Check the community at /community/h/BeginnerTooltips")
    print("=" * 60)
