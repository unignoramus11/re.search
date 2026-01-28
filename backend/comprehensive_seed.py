#!/usr/bin/env python3
"""
Comprehensive seed data for Hadron - Where IIIT Ideas Collide
Populates the database with realistic sample data for all tables
"""

import sqlite3
import json
import os
from datetime import datetime, timedelta

# Database path (should match the one used by FastAPI)
DB_PATH = "database.db"


def get_placeholder_image() -> tuple:
    """Generate a simple placeholder image as bytes"""
    # Try to load from seed_databank if available
    base_paths = [
        "seed_databank/assets/lab_logos",
        "../seed_databank/assets/lab_logos",
        "/app/seed_databank/assets/lab_logos",
    ]
    for base_path in base_paths:
        placeholder_path = os.path.join(base_path, "placeholder.png")
        try:
            with open(placeholder_path, "rb") as f:
                return f.read(), "image/png"
        except FileNotFoundError:
            continue
    return None, "image/png"


def create_sample_data():
    """Create comprehensive sample data for the database"""

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Get placeholder image for labs
    placeholder_image, placeholder_mime = get_placeholder_image()

    try:
        print("🌱 Starting comprehensive database seeding...")

        # 1. Create Lab data
        print("📚 Creating labs...")
        labs_data = [
            (
                1,
                "AI Research Lab",
                "Advancing artificial intelligence through innovative research",
                "Artificial Intelligence",
            ),
            (
                2,
                "Computer Vision Lab",
                "Developing cutting-edge computer vision algorithms",
                "Computer Vision",
            ),
            (
                3,
                "NLP Research Group",
                "Natural language processing and understanding",
                "Natural Language Processing",
            ),
            (
                4,
                "Robotics Laboratory",
                "Autonomous systems and robotic intelligence",
                "Robotics",
            ),
            (
                5,
                "Machine Learning Lab",
                "Statistical learning and predictive modeling",
                "Machine Learning",
            ),
        ]

        for lab_data in labs_data:
            cursor.execute(
                """
                INSERT OR REPLACE INTO lab (id, name, description, field_of_study, image_data, image_mime_type)
                VALUES (?, ?, ?, ?, ?, ?)
            """,
                (*lab_data, placeholder_image, placeholder_mime),
            )

        # 2. Create Paper data
        print("📄 Creating papers...")

        # Helper to get recent dates
        def recent_date(days_ago):
            return (datetime.now() - timedelta(days=days_ago)).strftime(
                "%Y-%m-%d %H:%M:%S"
            )

        papers_data = [
            (
                1,
                "Attention Is All You Need",
                "We propose a new simple network architectures, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.",
                "Ashish Vaswani, Noam Shazeer, Niki Parmar",
                "https://arxiv.org/abs/1706.03762",
                "https://arxiv.org/pdf/1706.03762.pdf",
                "1706.03762",
                recent_date(2),
                '["cs.CL", "cs.LG"]',
                3,
            ),
            (
                2,
                "BERT: Pre-training of Deep Bidirectional Transformers",
                "We introduce a new language representation model called BERT, which stands for Bidirectional Encoder Representations from Transformers.",
                "Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova",
                "https://arxiv.org/abs/1810.04805",
                "https://arxiv.org/pdf/1810.04805.pdf",
                "1810.04805",
                recent_date(5),
                '["cs.CL"]',
                3,
            ),
            (
                3,
                "ResNet: Deep Residual Learning for Image Recognition",
                "We present a residual learning framework to ease the training of networks that are substantially deeper than those used previously.",
                "Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun",
                "https://arxiv.org/abs/1512.03385",
                "https://arxiv.org/pdf/1512.03385.pdf",
                "1512.03385",
                recent_date(1),
                '["cs.CV"]',
                2,
            ),
            (
                4,
                "GPT-3: Language Models are Few-Shot Learners",
                "We show that scaling up language models greatly improves task-agnostic, few-shot performance, sometimes even reaching competitiveness with prior state-of-the-art fine-tuning approaches.",
                "Tom B. Brown, Benjamin Mann, Nick Ryder",
                "https://arxiv.org/abs/2005.14165",
                "https://arxiv.org/pdf/2005.14165.pdf",
                "2005.14165",
                recent_date(10),
                '["cs.CL", "cs.AI"]',
                1,
            ),
            (
                5,
                "Deep Q-Network",
                "We present the first deep learning model to successfully learn control policies directly from high-dimensional sensory input using reinforcement learning.",
                "Volodymyr Mnih, Koray Kavukcuoglu, David Silver",
                "https://arxiv.org/abs/1312.5602",
                "https://arxiv.org/pdf/1312.5602.pdf",
                "1312.5602",
                recent_date(15),
                '["cs.AI", "cs.LG"]',
                1,
            ),
        ]

        cursor.executemany(
            """
            INSERT OR REPLACE INTO paper (id, title, abstract, authors, url, pdf_url, arxiv_id, published_date, categories, lab_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
            papers_data,
        )

        # 3. Create Post data (feed content)
        print("📱 Creating posts...")
        posts_data = [
            (
                1,
                "Just published our latest research on transformer architectures! The attention mechanism is revolutionizing how we think about sequence modeling. 🚀 #AI #Research",
                "2024-01-15 10:30:00",
                1,
                1,
                1,
            ),
            (
                2,
                "Excited to share our BERT findings - bidirectional training makes such a difference in language understanding tasks! 📚",
                "2024-01-14 14:20:00",
                2,
                2,
                2,
            ),
            (
                3,
                "Computer vision breakthrough: ResNet's skip connections are game-changing for deep networks. The deeper, the better! 👁️",
                "2024-01-13 16:45:00",
                3,
                3,
                3,
            ),
            (
                4,
                "Working on some amazing robotics projects this semester. Autonomous navigation is getting incredibly sophisticated 🤖",
                "2024-01-12 09:15:00",
                1,
                None,
                4,
            ),
            (
                5,
                "Machine learning models are becoming more interpretable thanks to attention visualization techniques ✨",
                "2024-01-11 11:30:00",
                2,
                None,
                5,
            ),
        ]

        cursor.executemany(
            """
            INSERT OR REPLACE INTO post (id, content, created_at, user_id, paper_id, lab_id)
            VALUES (?, ?, ?, ?, ?, ?)
        """,
            posts_data,
        )

        # 4. Create Podcast data
        print("🎧 Creating podcasts...")
        podcasts_data = [
            (
                1,
                "The Transformer Revolution",
                "A deep dive into the attention mechanism and how transformers changed NLP forever",
                1,
                "2024-01-10 10:00:00",
                45,
                1,
            ),
            (
                2,
                "BERT and Beyond: Language Understanding",
                "Exploring bidirectional transformers and their impact on language models",
                2,
                "2024-01-09 10:00:00",
                38,
                2,
            ),
            (
                3,
                "Computer Vision Breakthroughs",
                "From CNNs to Vision Transformers - the evolution of computer vision",
                3,
                "2024-01-08 10:00:00",
                42,
                3,
            ),
            (
                4,
                "AI Ethics in Research",
                "Discussing responsible AI development and ethical considerations",
                1,
                "2024-01-07 10:00:00",
                35,
                None,
            ),
        ]

        cursor.executemany(
            """
            INSERT OR REPLACE INTO podcast (id, title, description, paper_id, created_at, duration_minutes, user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
            podcasts_data,
        )

        # 5. Create Reel data
        print("🎬 Creating reels...")
        reels_data = [
            (
                1,
                "Quick explanation of attention mechanisms in 60 seconds! ⚡",
                "https://example.com/reel1.mp4",
                "https://via.placeholder.com/400x600?text=Attention",
                1,
                1,
                "2024-01-15 15:30:00",
            ),
            (
                2,
                "BERT vs GPT: What's the difference? 🤔",
                "https://example.com/reel2.mp4",
                "https://via.placeholder.com/400x600?text=BERT+vs+GPT",
                2,
                2,
                "2024-01-14 12:20:00",
            ),
            (
                3,
                "ResNet architecture explained visually 📊",
                "https://example.com/reel3.mp4",
                "https://via.placeholder.com/400x600?text=ResNet",
                3,
                3,
                "2024-01-13 18:45:00",
            ),
            (
                4,
                "Day in the life of an AI researcher 👨‍💻",
                "https://example.com/reel4.mp4",
                "https://via.placeholder.com/400x600?text=AI+Life",
                1,
                None,
                "2024-01-12 20:15:00",
            ),
        ]

        cursor.executemany(
            """
            INSERT OR REPLACE INTO reel (id, title, video_url, thumbnail_url, user_id, paper_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
            reels_data,
        )

        # 6. Update existing users with more data
        print("👥 Updating user profiles...")
        user_updates = [
            (
                "AI researcher passionate about transformers and attention mechanisms",
                "[]",
                1,
            ),
            (
                "Computer vision enthusiast working on object detection and recognition",
                "[1, 2]",
                2,
            ),
            (
                "NLP researcher exploring language understanding and generation",
                "[3]",
                3,
            ),
        ]

        cursor.executemany(
            """
            UPDATE user SET bio = ?, followed_labs = ?
            WHERE id = ?
        """,
            user_updates,
        )

        # 7. Create some additional interactions
        print("💬 Creating interactions...")

        # Like some posts
        likes_data = [
            (1, 1, "post", "2024-01-15 11:00:00"),
            (2, 1, "post", "2024-01-15 11:05:00"),
            (3, 2, "post", "2024-01-14 15:00:00"),
            (1, 2, "post", "2024-01-14 15:30:00"),
        ]

        cursor.executemany(
            """
            INSERT OR REPLACE INTO like (user_id, target_id, target_type, created_at)
            VALUES (?, ?, ?, ?)
        """,
            likes_data,
        )

        # Commit all changes
        conn.commit()
        print("✅ Comprehensive seeding completed successfully!")

        # Print summary
        cursor.execute("SELECT COUNT(*) FROM user")
        user_count = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM lab")
        lab_count = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM paper")
        paper_count = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM post")
        post_count = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM podcast")
        podcast_count = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM reel")
        reel_count = cursor.fetchone()[0]

        print(
            f"""
📊 Database Summary:
   👥 Users: {user_count}
   🏢 Labs: {lab_count}
   📄 Papers: {paper_count}
   📱 Posts: {post_count}
   🎧 Podcasts: {podcast_count}
   🎬 Reels: {reel_count}
        """
        )

    except Exception as e:
        print(f"❌ Error during seeding: {e}")
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    create_sample_data()
