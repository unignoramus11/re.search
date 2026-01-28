"""
Simple seed script to populate communities and discussions for testing
"""

import sqlite3
import json
from datetime import datetime

def seed_simple_data():
    # Connect to the database
    conn = sqlite3.connect('database.db')
    cursor = conn.cursor()
    
    # Insert sample users (without password hashing)
    users_data = [
        (1, 'researcher_alice', 'alice@iiit.ac.in', 'hashed_password', 'Dr. Alice Smith', 'AI/ML researcher focusing on computer vision', 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200', datetime.now().isoformat(), 'IIIT Hyderabad', 'Computer Vision, Machine Learning', 'Assistant Professor', 45, 30),
        (2, 'bio_researcher', 'bio@iiit.ac.in', 'hashed_password', 'Dr. Bio Scientist', 'Computational biology and genomics expert', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200', datetime.now().isoformat(), 'IIIT Hyderabad', 'Bioinformatics, Genomics', 'Professor', 67, 45),
        (3, 'climate_scientist', 'climate@iiit.ac.in', 'hashed_password', 'Dr. Climate Expert', 'Climate modeling and environmental data analysis', 'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?w=200', datetime.now().isoformat(), 'Stanford University', 'Climate Science, Data Analysis', 'Senior Scientist', 89, 52)
    ]
    
    cursor.executemany('''
        INSERT OR REPLACE INTO user 
        (id, username, email, hashed_password, full_name, bio, profile_pic, created_at, affiliation, research_interests, academic_title, followers_count, following_count)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', users_data)
    
    # Insert sample communities
    communities_data = [
        (1, 'MachineLearning', 'Machine Learning', 'Discuss latest ML research, papers, and techniques. Share your findings and collaborate on cutting-edge projects.', None, None, 15420, datetime.now().isoformat(), 'Computer Science', '["AI", "Deep Learning", "Neural Networks", "Computer Vision"]', '["Be respectful and professional", "Share quality research content", "No spam or self-promotion", "Cite sources properly"]', 1),
        (2, 'Bioinformatics', 'Bioinformatics', 'Computational biology and genomics research community. Discuss algorithms, databases, and analysis methods.', None, None, 8350, datetime.now().isoformat(), 'Biology', '["Biology", "Genomics", "Computational", "Algorithms"]', '["Be respectful and professional", "Share quality research content", "No spam or self-promotion"]', 2),
        (3, 'ClimateScience', 'Climate Science', 'Climate modeling, environmental data analysis, and sustainability research. Join discussions on climate change and solutions.', None, None, 5680, datetime.now().isoformat(), 'Environmental Science', '["Climate", "Environment", "Modeling", "Sustainability"]', '["Be respectful and professional", "Share quality research content", "Focus on scientific evidence"]', 3),
        (4, 'QuantumComputing', 'Quantum Computing', 'Explore the future of computation with quantum algorithms, hardware, and theoretical developments.', None, None, 3240, datetime.now().isoformat(), 'Physics', '["Quantum", "Computing", "Algorithms", "Physics"]', '["Be respectful and professional", "Share quality research content", "Welcome beginners"]', 1),
        (5, 'DataScience', 'Data Science', 'Data analysis, machine learning applications, and statistical methods for research and industry.', None, None, 12890, datetime.now().isoformat(), 'Computer Science', '["Data Science", "Statistics", "Analytics", "Visualization"]', '["Be respectful and professional", "Share quality research content", "Help others learn"]', 1)
    ]
    
    cursor.executemany('''
        INSERT OR REPLACE INTO community 
        (id, name, display_name, description, icon_url, banner_url, member_count, created_at, research_field, tags, rules, creator_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', communities_data)
    
    # Insert sample discussions
    discussions_data = [
        (1, 'New Transformer Architecture Shows 40% Improvement', 'Just published our paper on attention mechanisms that significantly improve efficiency on long sequences. The key insight is using hierarchical attention patterns that reduce computational complexity from O(n²) to O(n log n). Would love to get feedback from the community!', datetime.now().isoformat(), datetime.now().isoformat(), 156, 12, 1234, True, False, 'paper', 1, 1, None, None),
        (2, 'Looking for collaboration on protein folding prediction', "We're working on AlphaFold improvements and need computational expertise in molecular dynamics simulations. Our lab has access to high-performance computing resources and experimental validation capabilities.", datetime.now().isoformat(), datetime.now().isoformat(), 89, 3, 567, False, False, 'collaboration', 2, 2, None, None),
        (3, 'Climate Model Accuracy: Latest Benchmarks', 'Sharing our latest results on climate model validation against historical data. We achieved 15% improvement in temperature prediction accuracy using ensemble methods.', datetime.now().isoformat(), datetime.now().isoformat(), 67, 8, 890, False, False, 'paper', 3, 3, None, None),
        (4, 'Quantum Algorithm for Graph Problems - Need Reviewers', 'Developed a new quantum algorithm for maximum clique problems. Looking for experts in quantum complexity theory to review our approach before submission.', datetime.now().isoformat(), datetime.now().isoformat(), 34, 2, 245, False, False, 'collaboration', 1, 4, None, None),
        (5, 'Best Practices for Large-Scale Data Processing?', 'Working with 100TB+ datasets and running into memory issues. What tools and techniques do you recommend for distributed processing?', datetime.now().isoformat(), datetime.now().isoformat(), 78, 15, 456, False, False, 'question', 1, 5, None, None)
    ]
    
    cursor.executemany('''
        INSERT OR REPLACE INTO discussion 
        (id, title, content, created_at, updated_at, upvotes, downvotes, views, is_pinned, is_locked, discussion_type, author_id, community_id, topic_id, paper_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', discussions_data)
    
    # Insert sample community memberships
    memberships_data = [
        (1, 1, 1, datetime.now().isoformat(), 'admin'),
        (2, 2, 2, datetime.now().isoformat(), 'admin'),
        (3, 3, 3, datetime.now().isoformat(), 'admin'),
        (4, 1, 2, datetime.now().isoformat(), 'member'),
        (5, 1, 5, datetime.now().isoformat(), 'member'),
        (6, 2, 1, datetime.now().isoformat(), 'member'),
        (7, 3, 1, datetime.now().isoformat(), 'member')
    ]
    
    cursor.executemany('''
        INSERT OR REPLACE INTO communitymembership 
        (id, user_id, community_id, joined_at, role)
        VALUES (?, ?, ?, ?, ?)
    ''', memberships_data)
    
    conn.commit()
    conn.close()
    
    print("✅ Simple seed data inserted successfully!")
    print("Created:")
    print("- 3 Users")
    print("- 5 Communities") 
    print("- 5 Discussions")
    print("- 7 Community memberships")

if __name__ == "__main__":
    seed_simple_data()