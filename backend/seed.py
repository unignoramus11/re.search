"""
Comprehensive Seed Script for Hadron - Where IIIT Ideas Collide
Seeds: Categories, Labs, Default Users, Papers, Posts, Reels, Discussions
"""

from sqlmodel import Session, select, SQLModel
from .database import engine
from .models import (
    User,
    Lab,
    Paper,
    Post,
    Reel,
    Comment,
    Community,
    Discussion,
    Topic,
    DiscussionReply,
    Vote,
    Category,
)
from .papers_service import add_paper_by_arxiv_id
from datetime import datetime, timedelta
import random
import json
import os
import time
from passlib.context import CryptContext
from .utils.colors import get_unique_community_color

# Setup hashing for seed users
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def get_password_hash(password: str) -> str:
    """Hash a password for storing"""
    try:
        return pwd_context.hash(password)
    except Exception:
        return "hashed_password_placeholder"


def load_json_file(filename: str) -> list:
    """Load a JSON file from seed_databank directory"""
    # Try different paths (running from different contexts)
    paths_to_try = [
        f"seed_databank/{filename}",
        f"../seed_databank/{filename}",
        f"/app/seed_databank/{filename}",
        os.path.join(os.path.dirname(__file__), "..",
                     "seed_databank", filename),
    ]

    for path in paths_to_try:
        try:
            with open(path, "r") as f:
                return json.load(f)
        except FileNotFoundError:
            continue

    print(f"Warning: Could not find {filename} in seed_databank")
    return []


# Sample attractive abstracts for posts
ATTRACTIVE_ABSTRACTS = [
    "🚀 Breaking: New AI breakthrough achieves human-level performance! This groundbreaking research pushes the boundaries of what's possible in machine learning. #AI #MachineLearning #Research",
    "🧠 Mind-blowing discovery in neural networks! Researchers unveil a revolutionary approach that could transform how we build AI systems. #DeepLearning #Innovation",
    "🔬 Science meets AI in this incredible study! The findings could revolutionize how we approach complex problems in healthcare and beyond. #AIforGood #Healthcare",
    "⚡ Speed breakthrough! New algorithm processes data 100x faster while maintaining accuracy. This changes everything for real-time AI applications. #Performance #Algorithm",
    "🌟 The future of robotics is here! This research demonstrates unprecedented capabilities in robotic manipulation and autonomous systems. #Robotics #Automation",
    "🎯 Precision redefined! Novel technique achieves state-of-the-art results on multiple benchmarks. A must-read for ML researchers. #SOTA #Benchmark",
    "💡 Innovation alert! Researchers combine quantum computing with machine learning for groundbreaking results. #QuantumML #FutureTech",
    "🔐 Privacy meets performance! New federated learning approach protects user data while enabling powerful AI models. #Privacy #FederatedLearning",
]

# Sample discussion topics
DISCUSSION_TOPICS = [
    {"title": "What's your take on the latest GPT model?", "type": "general"},
    {
        "title": "Looking for collaborators on computer vision project",
        "type": "collaboration",
    },
    {"title": "Help: Training instability in transformer models", "type": "question"},
    {"title": "New benchmark results for image classification", "type": "paper"},
    {"title": "Career advice for ML researchers", "type": "general"},
    {"title": "Best practices for reproducible research", "type": "question"},
    {"title": "Exciting developments in multimodal learning", "type": "general"},
    {"title": "Resources for getting started with RL", "type": "question"},
]


def seed_categories(session: Session) -> dict:
    """
    Seed categories from categories.json
    Returns dict mapping category code to Category object
    """
    print("Seeding Categories...")
    categories_data = load_json_file("categories.json")

    categories_map = {}
    for cat_data in categories_data:
        # Check if already exists
        existing = session.exec(
            select(Category).where(Category.code == cat_data["code"])
        ).first()

        if existing:
            categories_map[cat_data["code"]] = existing
            continue

        category = Category(code=cat_data["code"], name=cat_data["name"])
        session.add(category)
        session.flush()
        session.refresh(category)
        categories_map[cat_data["code"]] = category

    session.commit()
    print(f"  Created/loaded {len(categories_map)} categories")
    return categories_map


def load_image_as_bytes(logo_path: str) -> tuple:
    """
    Load an image file as bytes and determine its MIME type.
    Returns (image_bytes, mime_type) or (None, None) if not found.
    """
    if not logo_path:
        return None, None

    # Normalize the path - remove leading ./
    if logo_path.startswith("./"):
        logo_path = logo_path[2:]

    # Try different base paths
    base_paths = [
        "seed_databank",
        "../seed_databank",
        "/app/seed_databank",
        os.path.join(os.path.dirname(__file__), "..", "seed_databank"),
    ]

    for base_path in base_paths:
        full_path = os.path.join(base_path, logo_path)
        try:
            with open(full_path, "rb") as f:
                image_bytes = f.read()
                # Determine MIME type from extension
                ext = os.path.splitext(logo_path)[1].lower()
                mime_types = {
                    ".png": "image/png",
                    ".jpg": "image/jpeg",
                    ".jpeg": "image/jpeg",
                    ".gif": "image/gif",
                    ".webp": "image/webp",
                    ".svg": "image/svg+xml",
                }
                mime_type = mime_types.get(ext, "image/png")
                return image_bytes, mime_type
        except FileNotFoundError:
            continue

    print(f"  Warning: Could not find image file: {logo_path}")
    return None, None


def seed_labs(session: Session) -> dict:
    """
    Seed labs from labs_data.json
    Returns dict mapping lab code to Lab object
    """
    print("Seeding Labs...")
    labs_data = load_json_file("labs_data.json")

    labs_map = {}
    for lab_data in labs_data:
        # Check if already exists
        existing = session.exec(select(Lab).where(
            Lab.code == lab_data["code"])).first()

        if existing:
            labs_map[lab_data["code"]] = existing
            continue

        # Load image as binary data
        logo_path = lab_data.get("logo")
        image_data, mime_type = load_image_as_bytes(logo_path)

        lab = Lab(
            code=lab_data["code"],
            name=lab_data["name"],
            description=lab_data.get("description"),
            field_of_study=lab_data["field_of_study"],
            website=lab_data.get("website"),
            image_data=image_data,
            image_mime_type=mime_type,
        )
        session.add(lab)
        session.flush()
        session.refresh(lab)
        labs_map[lab_data["code"]] = lab

    session.commit()
    print(f"  Created/loaded {len(labs_map)} labs")
    return labs_map


def seed_default_users(session: Session, categories_map: dict) -> list:
    """
    Seed default users from default_user.json
    Users have:
    - name, email, password (hashed)
    - role (default: student, admin from JSON gets super_admin)
    - posts_liked: []
    - reels_interaction: {}
    - category_interests: {category_code: score, ...}

    Returns list of User objects
    """
    print("Seeding Default Users...")
    users_data = load_json_file("default_user.json")

    users = []
    for user_data in users_data:
        # Generate username from email
        email = user_data["email"]
        username = email.split("@")[0].replace(".", "_")

        # Check if already exists
        existing = session.exec(
            select(User).where(User.email == email)).first()

        if existing:
            users.append(existing)
            continue

        # Get role from JSON or default based on email
        role = user_data.get("role", "student")
        if not role or role == "student":
            if "admin" in email.lower():
                role = "super_admin"
            elif "faculty" in email.lower():
                role = "faculty"

        # Initialize category interests with all categories at score 0
        category_interests = {code: 0 for code in categories_map.keys()}

        user = User(
            username=username,
            email=email,
            full_name=user_data.get("name"),
            bio=user_data.get("bio", "Research Enthusiast"),
            hashed_password=get_password_hash(user_data["password"]),
            role=role,
            posts_liked="[]",
            reels_interaction="{}",
            category_interests=json.dumps(category_interests),
        )
        session.add(user)
        session.flush()
        session.refresh(user)
        users.append(user)

    session.commit()
    print(f"  Created/loaded {len(users)} default users")
    return users


def seed_sample_communities(session: Session, users: list) -> list:
    """Seed sample research communities"""
    print("Seeding Communities...")

    communities_data = [
        {
            "name": "MachineLearning",
            "display_name": "Machine Learning",
            "field": "Computer Science",
            "desc": "Discussions about ML, DL, and AI research.",
            "icon": "https://img.icons8.com/?size=100&id=114322&format=png&color=000000",
        },
        {
            "name": "ComputerVision",
            "display_name": "Computer Vision",
            "field": "Computer Science",
            "desc": "Everything related to CV, image processing, and visual AI.",
            "icon": "https://img.icons8.com/?size=100&id=55523&format=png&color=000000",
        },
        {
            "name": "NLP",
            "display_name": "NLP Research",
            "field": "Computer Science",
            "desc": "Natural Language Processing, LLMs, and linguistics.",
            "icon": "https://img.icons8.com/?size=100&id=20421&format=png&color=000000",
        },
        {
            "name": "Robotics",
            "display_name": "Robotics",
            "field": "Engineering",
            "desc": "Robots, automation, and control theory.",
            "icon": "https://img.icons8.com/?size=100&id=15060&format=png&color=000000",
        },
        {
            "name": "AskResearch",
            "display_name": "Ask Researchers",
            "field": "General",
            "desc": "Ask questions to the research community.",
            "icon": "https://img.icons8.com/?size=100&id=53383&format=png&color=000000",
        },
    ]

    created_communities = []
    for c_data in communities_data:
        # Check if exists
        existing = session.exec(
            select(Community).where(Community.name == c_data["name"])
        ).first()

        if existing:
            created_communities.append(existing)
            continue

        c = Community(
            name=c_data["name"],
            display_name=c_data["display_name"],
            description=c_data["desc"],
            research_field=c_data["field"],
            icon_url=c_data["icon"],
            member_count=random.randint(50, 5000),
            creator_id=random.choice(users).id if users else None,
            tags=json.dumps([c_data["field"], "Research"]),
            color=get_unique_community_color(session, Community),
        )
        session.add(c)
        created_communities.append(c)

    session.commit()
    print(f"  Created/loaded {len(created_communities)} communities")
    return created_communities


def seed_papers(session: Session, labs_map: dict) -> list:
    """Seed papers by fetching from arXiv using arxiv_id from papers.json"""
    print("Seeding Papers...")

    papers = []
    papers_data = load_json_file("papers.json")

    if not papers_data:
        print("  No papers data found in papers.json")
        return papers

    total = len(papers_data)
    success_count = 0

    for i, paper_data in enumerate(papers_data, 1):
        arxiv_id = paper_data.get("arxiv_id")
        lab_code = paper_data.get("lab_code", "EXT")

        if not arxiv_id:
            print(f"  [{i}/{total}] Skipping entry without arxiv_id")
            continue

        try:
            print(f"  [{i}/{total}] Fetching {arxiv_id} from arXiv...")

            # Use add_paper_by_arxiv_id to fetch from arXiv and create paper/post/reel
            paper, post, reel, podcast = add_paper_by_arxiv_id(
                session=session,
                arxiv_id=arxiv_id,
                lab_code=lab_code,
                create_post=True,
                create_reel=True,
                create_podcast=False,
            )

            papers.append(paper)
            success_count += 1

            # Verify post and reel were created
            post_status = "✓" if post else "✗"
            reel_status = "✓" if reel else "✗"

            print(f"      ✓ Paper: {paper.title[:50]}...")
            print(f"      {post_status} Post | {reel_status} Reel")

            # Add small delay between papers for system stability
            # Carousel + reel generation already takes significant time per paper
            if i < total:
                delay = 3  # 3 seconds between papers
                print(f"      Waiting {delay}s before next paper...")
                time.sleep(delay)

        except Exception as e:
            print(f"  [{i}/{total}] ✗ Error fetching paper {arxiv_id}: {e}")
            import traceback

            traceback.print_exc()
            continue

    print(f"  Successfully added {success_count}/{total} papers")
    return papers


def seed_posts(session: Session, papers: list, users: list) -> list:
    """Get posts that were created by seed_papers (via add_paper_by_arxiv_id)"""
    print("Checking Posts...")

    posts = []
    for paper in papers:
        post = session.exec(select(Post).where(
            Post.paper_id == paper.id)).first()
        if post:
            posts.append(post)

    print(f"  Found {len(posts)} posts")
    return posts


def seed_reels(session: Session, papers: list, users: list) -> list:
    """Get reels that were created by seed_papers (via add_paper_by_arxiv_id)"""
    print("Checking Reels...")

    reels = []
    for paper in papers:
        reel = session.exec(select(Reel).where(
            Reel.paper_id == paper.id)).first()
        if reel:
            reels.append(reel)

    print(f"  Found {len(reels)} reels")
    return reels


# Podcast seeding removed - podcasts should only be created by admins via API


def seed_discussions(session: Session, communities: list, users: list) -> list:
    """Seed sample discussions in communities"""
    print("Seeding Discussions...")

    discussions = []

    if not communities or not users:
        print("  Skipping discussions - no communities or users")
        return discussions

    for i, topic_data in enumerate(DISCUSSION_TOPICS):
        community = communities[i % len(communities)]
        author = users[i % len(users)]

        # Check if discussion exists
        existing = session.exec(
            select(Discussion).where(Discussion.title == topic_data["title"])
        ).first()

        if existing:
            discussions.append(existing)
            continue

        discussion = Discussion(
            title=topic_data["title"],
            content=f"This is a discussion about: {topic_data['title']}\n\nShare your thoughts and experiences below!",
            discussion_type=topic_data["type"],
            upvotes=random.randint(10, 200),
            downvotes=random.randint(0, 20),
            views=random.randint(50, 1000),
            author_id=author.id,
            community_id=community.id,
            created_at=datetime.utcnow() - timedelta(hours=random.randint(1, 168)),
        )
        session.add(discussion)
        discussions.append(discussion)

    session.commit()
    print(f"  Created/loaded {len(discussions)} discussions")
    return discussions


def seed_comments(session: Session, posts: list, users: list) -> list:
    """Seed sample comments on posts"""
    print("Seeding Comments...")

    comments = []
    sample_comments = [
        "Great research! This is exactly what the field needed.",
        "Interesting approach. Have you considered extending this to other domains?",
        "The methodology is solid. Looking forward to the follow-up work.",
        "This could have huge implications for real-world applications!",
        "Nice work! The visualizations really help understand the concepts.",
        "I have some questions about the experimental setup. Can you elaborate?",
        "Fascinating results. The comparison with baselines is convincing.",
        "This is groundbreaking! Shared with my research group.",
    ]

    if not posts or not users:
        print("  Skipping comments - no posts or users")
        return comments

    for post in posts[:5]:  # Add comments to first 5 posts
        num_comments = random.randint(2, 5)
        for j in range(num_comments):
            comment = Comment(
                content=sample_comments[j % len(sample_comments)],
                user_id=random.choice(users).id,
                post_id=post.id,
                created_at=datetime.utcnow() - timedelta(hours=random.randint(1, 24)),
            )
            session.add(comment)
            comments.append(comment)

    session.commit()
    print(f"  Created/loaded {len(comments)} comments")
    return comments


def seed_data():
    """
    Main seeding function - resets database and seeds all initial data
    NOTE: Papers are NOT seeded here. Use ./scripts/add_papers.sh to add papers separately.
    """
    # 1. Reset Database
    print("=" * 60)
    print("🌱 Starting Database Seed...")
    print("=" * 60)

    print("\nResetting database...")
    SQLModel.metadata.drop_all(engine)
    SQLModel.metadata.create_all(engine)

    with Session(engine) as session:
        # 2. Seed Categories from JSON
        categories_map = seed_categories(session)

        # 3. Seed Labs from JSON
        labs_map = seed_labs(session)

        # 4. Seed Default Users from JSON
        users = seed_default_users(session, categories_map)

        # 5. Seed Sample Communities
        communities = seed_sample_communities(session, users)

        # Papers, Posts, and Reels are NOT seeded here
        # Use ./scripts/add_papers.sh to add papers separately without clearing the database
        papers = []
        posts = []
        reels = []

        # 9. Seed Discussions in Communities - DISABLED (communities exist, no topics)
        # discussions = seed_discussions(session, communities, users)
        discussions = []

        # 11. Seed Comments (none since no posts)
        comments = []

        print("\n" + "=" * 60)
        print("✅ Seeding Complete!")
        print("=" * 60)
        print(f"  Categories: {len(categories_map)}")
        print(f"  Labs: {len(labs_map)}")
        print(f"  Users: {len(users)}")
        print(f"  Communities: {len(communities)}")
        print(
            f"  Papers: {len(papers)} (use ./scripts/add_papers.sh to add papers)")
        print(f"  Posts: {len(posts)}")
        print(f"  Reels: {len(reels)}")
        print(f"  Podcasts: 0 (Admin-only)")
        print(f"  Discussions: {len(discussions)}")
        print(f"  Comments: {len(comments)}")

        # Print login info
        if users:
            print("\n📝 Default Login Credentials:")
            for user_data in load_json_file("default_user.json"):
                email = user_data["email"]
                username = email.split("@")[0].replace(".", "_")
                print(
                    f"   Username: {username}, Password: {user_data['password']}")

        print("\n" + "=" * 60)
        print("📄 To add papers, run: ./scripts/add_papers.sh")
        print("=" * 60)


def seed_data_incremental():
    """
    Incremental seeding - adds missing data without resetting
    """
    print("=" * 60)
    print("🌱 Starting Incremental Seed...")
    print("=" * 60)

    SQLModel.metadata.create_all(engine)  # Create tables if not exists

    with Session(engine) as session:
        categories_map = seed_categories(session)
        labs_map = seed_labs(session)
        users = seed_default_users(session, categories_map)
        communities = seed_sample_communities(session, users)
        papers = seed_papers(session, labs_map)
        posts = seed_posts(session, papers, users)
        reels = seed_reels(session, papers, users)
        # discussions = seed_discussions(session, communities, users)  # DISABLED
        discussions = []
        comments = seed_comments(session, posts, users)

        print("\n✅ Incremental Seeding Complete!")
        print(f"  Papers: {len(papers)}")
        print(f"  Posts: {len(posts)}")
        print(f"  Reels: {len(reels)}")
        print(f"  Podcasts: 0 (Admin-only)")
        print(f"  Discussions: {len(discussions)}")
        print(f"  Comments: {len(comments)}")


if __name__ == "__main__":
    seed_data()
