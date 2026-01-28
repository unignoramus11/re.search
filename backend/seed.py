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
from datetime import datetime, timedelta
import random
import json
import os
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


# Sample research papers data for seeding
SAMPLE_PAPERS = [
    {
        "arxiv_id": "2401.00001",
        "title": "Attention Is All You Need: A Comprehensive Review",
        "abstract": "The Transformer architecture has revolutionized natural language processing and beyond. This paper provides a comprehensive review of attention mechanisms, their applications, and future directions in deep learning research.",
        "authors": "John Smith, Jane Doe, Alex Johnson",
        "category_code": "cs.CL",
        "categories": ["cs.CL", "cs.AI", "cs.LG"],
    },
    {
        "arxiv_id": "2401.00002",
        "title": "Deep Reinforcement Learning for Robotic Manipulation",
        "abstract": "We present a novel deep reinforcement learning approach for robotic manipulation tasks. Our method achieves state-of-the-art performance on multiple benchmarks while requiring significantly less training time.",
        "authors": "Sarah Chen, Michael Brown, Lisa Wang",
        "category_code": "cs.RO",
        "categories": ["cs.RO", "cs.AI", "cs.LG"],
    },
    {
        "arxiv_id": "2401.00003",
        "title": "Vision Transformers for Medical Image Analysis",
        "abstract": "This paper explores the application of Vision Transformers (ViT) in medical imaging. We demonstrate significant improvements in disease detection accuracy compared to traditional CNN-based methods.",
        "authors": "David Kim, Emily Zhang, Robert Lee",
        "category_code": "cs.CV",
        "categories": ["cs.CV", "cs.AI"],
    },
    {
        "arxiv_id": "2401.00004",
        "title": "Quantum Computing for Machine Learning: A Survey",
        "abstract": "Quantum machine learning represents the intersection of quantum computing and machine learning. This comprehensive survey covers quantum algorithms for supervised and unsupervised learning.",
        "authors": "Maria Garcia, James Wilson, Anna Martinez",
        "category_code": "cs.LG",
        "categories": ["cs.LG", "quant-ph"],
    },
    {
        "arxiv_id": "2401.00005",
        "title": "Neural Architecture Search: Methods and Applications",
        "abstract": "Neural Architecture Search (NAS) automates the design of neural network architectures. We review recent advances in search strategies, evaluation methods, and practical applications.",
        "authors": "Chris Taylor, Jennifer Adams, Kevin Brown",
        "category_code": "cs.AI",
        "categories": ["cs.AI", "cs.LG", "cs.NE"],
    },
    {
        "arxiv_id": "2401.00006",
        "title": "Federated Learning: Privacy-Preserving Machine Learning",
        "abstract": "Federated learning enables collaborative model training without sharing raw data. This paper presents new algorithms for handling heterogeneous data distributions and communication efficiency.",
        "authors": "Rachel Green, Thomas White, Nancy Black",
        "category_code": "cs.CR",
        "categories": ["cs.CR", "cs.LG", "cs.DC"],
    },
    {
        "arxiv_id": "2401.00007",
        "title": "Graph Neural Networks for Social Network Analysis",
        "abstract": "We introduce a novel graph neural network architecture for analyzing social networks. Our approach captures both structural and temporal dynamics of user interactions.",
        "authors": "Mark Johnson, Laura Davis, Peter Wilson",
        "category_code": "cs.SI",
        "categories": ["cs.SI", "cs.LG", "cs.AI"],
    },
    {
        "arxiv_id": "2401.00008",
        "title": "Explainable AI: Making Black-Box Models Interpretable",
        "abstract": "As AI systems become more complex, interpretability becomes crucial. This paper surveys methods for explaining predictions of deep learning models in various domains.",
        "authors": "Sophie Turner, Daniel Moore, Emma Harris",
        "category_code": "cs.AI",
        "categories": ["cs.AI", "cs.LG", "cs.HC"],
    },
]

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

        # Fix image URL
        image_url = lab_data.get("logo")
        if image_url and image_url.startswith("./assets"):
            image_url = image_url.replace(
                "./assets", "http://localhost:8000/assets")

        lab = Lab(
            code=lab_data["code"],
            name=lab_data["name"],
            description=lab_data.get("description"),
            field_of_study=lab_data["field_of_study"],
            website=lab_data.get("website"),
            image_url=image_url,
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
            color=get_unique_community_color(session, Community)
        )
        session.add(c)
        created_communities.append(c)

    session.commit()
    print(f"  Created/loaded {len(created_communities)} communities")
    return created_communities


def seed_papers(session: Session, labs_map: dict) -> list:
    """Seed sample research papers"""
    print("Seeding Papers...")

    papers = []
    lab_codes = list(labs_map.keys())

    for paper_data in SAMPLE_PAPERS:
        # Check if already exists
        existing = session.exec(
            select(Paper).where(Paper.arxiv_id == paper_data["arxiv_id"])
        ).first()

        if existing:
            papers.append(existing)
            continue

        # Assign to a random lab
        lab_code = random.choice(lab_codes)
        lab = labs_map.get(lab_code)

        paper = Paper(
            arxiv_id=paper_data["arxiv_id"],
            title=paper_data["title"],
            abstract=paper_data["abstract"],
            authors=paper_data["authors"],
            url=f"https://arxiv.org/abs/{paper_data['arxiv_id']}",
            pdf_url=f"https://arxiv.org/pdf/{paper_data['arxiv_id']}.pdf",
            published_date=datetime.utcnow() - timedelta(days=random.randint(1, 30)),
            category_code=paper_data["category_code"],
            categories=json.dumps(paper_data["categories"]),
            lab_id=lab.id if lab else None,
        )
        session.add(paper)
        session.flush()
        session.refresh(paper)
        papers.append(paper)

    session.commit()
    print(f"  Created/loaded {len(papers)} papers")
    return papers


def seed_posts(session: Session, papers: list, users: list) -> list:
    """Seed sample posts from papers"""
    print("Seeding Posts...")

    posts = []

    for i, paper in enumerate(papers):
        # Check if post already exists for this paper
        existing = session.exec(select(Post).where(
            Post.paper_id == paper.id)).first()

        if existing:
            posts.append(existing)
            continue

        # Create post from paper
        attractive_abstract = ATTRACTIVE_ABSTRACTS[i % len(
            ATTRACTIVE_ABSTRACTS)]

        # Generate slides with images
        slides = [
            {
                "image_url": f"https://picsum.photos/seed/{paper.arxiv_id}_1/800/600",
                "description": paper.title,
            },
            {
                "image_url": f"https://picsum.photos/seed/{paper.arxiv_id}_2/800/600",
                "description": "Key Findings",
            },
            {
                "image_url": f"https://picsum.photos/seed/{paper.arxiv_id}_3/800/600",
                "description": "Methodology",
            },
        ]

        post = Post(
            content=(
                paper.abstract[:500] + "..."
                if len(paper.abstract) > 500
                else paper.abstract
            ),
            image_url=f"https://picsum.photos/seed/{paper.arxiv_id}/800/600",
            type="paper",
            slides=json.dumps(slides),
            attractive_abstract=attractive_abstract,
            like_count=random.randint(10, 500),
            user_id=random.choice(users).id if users else None,
            paper_id=paper.id,
            created_at=datetime.utcnow() - timedelta(hours=random.randint(1, 72)),
        )
        session.add(post)
        posts.append(post)

    session.commit()
    print(f"  Created/loaded {len(posts)} posts")
    return posts


def seed_reels(session: Session, papers: list, users: list) -> list:
    """Seed sample reels from papers"""
    print("Seeding Reels...")

    reels = []

    for paper in papers:
        # Check if reel already exists for this paper
        existing = session.exec(select(Reel).where(
            Reel.paper_id == paper.id)).first()

        if existing:
            reels.append(existing)
            continue

        # Create script from paper abstract
        script = f"""Welcome to this research summary!

Today we're exploring: {paper.title}

{paper.abstract[:300]}...

Key takeaways:
- Revolutionary approach in {paper.category_code or 'AI research'}
- Authored by {paper.authors.split(',')[0]} and colleagues
- Published on arXiv

Don't forget to like and follow for more research content!"""

        reel = Reel(
            video_url=None,  # Will be generated or placeholder
            caption=f"🔬 {paper.title[:100]}... #Research #AI #Science",
            script=script,
            status="pending",  # Can be generated later
            generation_mode="idea",
            duration=30.0,
            like_count=random.randint(50, 1000),
            dislike_count=random.randint(0, 50),
            paper_id=paper.id,
            user_id=random.choice(users).id if users else None,
            arxiv_id=paper.arxiv_id,
            created_at=datetime.utcnow() - timedelta(hours=random.randint(1, 48)),
        )
        session.add(reel)
        reels.append(reel)

    session.commit()
    print(f"  Created/loaded {len(reels)} reels")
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

        # 6. Seed Sample Papers
        papers = seed_papers(session, labs_map)

        # 7. Seed Posts from Papers
        posts = seed_posts(session, papers, users)

        # 8. Seed Reels from Papers
        reels = seed_reels(session, papers, users)

        # 9. Seed Discussions in Communities - DISABLED (communities exist, no topics)
        # discussions = seed_discussions(session, communities, users)
        discussions = []

        # 11. Seed Comments on Posts
        comments = seed_comments(session, posts, users)

        print("\n" + "=" * 60)
        print("✅ Seeding Complete!")
        print("=" * 60)
        print(f"  Categories: {len(categories_map)}")
        print(f"  Labs: {len(labs_map)}")
        print(f"  Users: {len(users)}")
        print(f"  Communities: {len(communities)}")
        print(f"  Papers: {len(papers)}")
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
