from datetime import datetime
from typing import Optional, List
from sqlmodel import Field, SQLModel, Relationship
from sqlalchemy import LargeBinary, Column
import uuid

# --- Helper Functions ---


def generate_uuid() -> str:
    return str(uuid.uuid4())


# --- Category Model ---


class Category(SQLModel, table=True):
    """ArXiv categories for paper classification"""

    id: Optional[int] = Field(default=None, primary_key=True)
    code: str = Field(index=True, unique=True)  # e.g., "cs.AI", "cs.LG"
    name: str  # e.g., "Artificial Intelligence"

    papers: List["Paper"] = Relationship(back_populates="primary_category")
    user_preferences: List["UserCategoryPreference"] = Relationship(
        back_populates="category"
    )


# --- User Model ---
class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    uuid: str = Field(default_factory=generate_uuid, index=True, unique=True)
    username: str = Field(index=True, unique=True)
    email: str = Field(index=True, unique=True)
    hashed_password: str
    full_name: Optional[str] = None
    bio: Optional[str] = None
    profile_pic: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Role-based access (super_admin, lab_admin, faculty, student)
    role: str = Field(default="student")

    # Academic profile fields
    affiliation: Optional[str] = None  # University/Institution
    research_interests: Optional[str] = Field(
        default="[]"
    )  # JSON array of research areas
    # "PhD Student", "Professor", "Researcher"
    academic_title: Optional[str] = None

    # Social/Academic Profile Links
    orcid_id: Optional[str] = None  # ORCID identifier
    google_scholar: Optional[str] = None  # Google Scholar profile URL
    linkedin: Optional[str] = None  # LinkedIn profile URL
    twitter: Optional[str] = None  # Twitter/X handle or URL
    github: Optional[str] = None  # GitHub username or URL
    personal_website: Optional[str] = None  # Personal website URL

    # Social counts (computed fields, updated via triggers or background jobs)
    followers_count: int = Field(default=0)
    following_count: int = Field(default=0)

    # User interaction tracking (as per TODO requirements)
    posts_liked: Optional[str] = Field(default="[]")  # JSON array of post UUIDs
    # JSON: {reel_uuid: "like"|"dislike", ...}
    reels_interaction: Optional[str] = Field(default="{}")
    # JSON: {category_code: score, ...} - updated with user interactions
    category_interests: Optional[str] = Field(default="{}")
    # JSON array of paper UUIDs that user has viewed
    papers_viewed: Optional[str] = Field(default="[]")

    # Relationships
    posts: List["Post"] = Relationship(back_populates="author")
    comments: List["Comment"] = Relationship(back_populates="user")
    category_preferences: List["UserCategoryPreference"] = Relationship(
        back_populates="user"
    )
    # For now, simplistic following (can be N:N link table later)
    followed_labs: Optional[str] = Field(default="[]")  # JSON string of lab IDs
    # Pinned communities for quick access
    pinned_communities: Optional[str] = Field(default="[]")  # JSON array of community IDs


class Lab(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    code: str = Field(index=True, unique=True)  # e.g., "EXT", "CVIT"
    name: str
    description: Optional[str] = None
    field_of_study: str
    website: Optional[str] = None
    image_data: Optional[bytes] = Field(
        default=None, sa_column=Column(LargeBinary)
    )  # Store image as blob
    image_mime_type: Optional[str] = Field(
        default="image/png"
    )  # MIME type for the image

    papers: List["Paper"] = Relationship(back_populates="lab")


class Paper(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    uuid: str = Field(default_factory=generate_uuid, index=True, unique=True)

    # ArXiv metadata
    arxiv_id: str = Field(index=True, unique=True)  # arXiv ID for reference
    title: str
    abstract: str
    authors: str  # Comma separated
    url: Optional[str] = None  # Link to arXiv page
    pdf_url: Optional[str] = None  # Direct PDF link
    published_date: Optional[datetime] = None

    # Category info
    category_code: Optional[str] = Field(default=None, foreign_key="category.code")
    primary_category: Optional[Category] = Relationship(back_populates="papers")
    # JSON string of all categories
    categories: Optional[str] = Field(default="[]")

    # Lab association (defaults to EXT)
    lab_id: Optional[int] = Field(default=None, foreign_key="lab.id")
    lab: Optional[Lab] = Relationship(back_populates="papers")

    # Content for post rendering (token-separated as per TODO)
    content_tokens: Optional[str] = Field(default=None)

    created_at: datetime = Field(default_factory=datetime.utcnow)

    posts: List["Post"] = Relationship(back_populates="paper")
    podcasts: List["Podcast"] = Relationship(back_populates="paper")
    reels: List["Reel"] = Relationship(back_populates="paper")


class Post(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    uuid: str = Field(default_factory=generate_uuid, index=True, unique=True)

    content: str
    image_url: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    type: str = Field(default="post")  # 'post' or 'paper'

    # Multi-slide support
    # JSON array of slide objects {image_url, description}
    slides: Optional[str] = Field(default="[]")

    # Enhanced content
    # AI-generated attractive version with emojis
    attractive_abstract: Optional[str] = None

    # Global like count (as per TODO requirements)
    like_count: int = Field(default=0)

    user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    author: Optional[User] = Relationship(back_populates="posts")

    paper_id: Optional[int] = Field(default=None, foreign_key="paper.id")
    paper: Optional[Paper] = Relationship(back_populates="posts")

    comments: List["Comment"] = Relationship(back_populates="post")


class Podcast(SQLModel, table=True):
    """Podcast episodes generated from papers (as per TODO requirements)"""

    id: Optional[int] = Field(default=None, primary_key=True)
    uuid: str = Field(default_factory=generate_uuid, index=True, unique=True)

    title: str
    description: str
    script: str  # Full podcast script (as per TODO)
    audio_url: Optional[str] = None  # URL to audio file (as per TODO)
    transcript_json: Optional[str] = None  # JSON string of timed transcript
    duration: Optional[int] = None  # Duration in seconds
    created_at: datetime = Field(default_factory=datetime.utcnow)

    paper_id: Optional[int] = Field(default=None, foreign_key="paper.id")
    paper: Optional[Paper] = Relationship(back_populates="podcasts")


class Reel(SQLModel, table=True):
    """Video reels generated from research papers (as per TODO requirements)"""

    id: Optional[int] = Field(default=None, primary_key=True)
    uuid: str = Field(default_factory=generate_uuid, index=True, unique=True)

    # Path to generated video file (as per TODO)
    video_url: Optional[str] = None
    # Auto-generated thumbnail (first frame)
    thumbnail_url: Optional[str] = None
    caption: Optional[str] = None  # Short caption for the reel
    script: Optional[str] = None  # Generated TTS script text
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Generation tracking
    # pending, processing, completed, failed
    status: str = Field(default="pending")
    # idea (abstract/intro) or result (results/conclusion)
    generation_mode: str = Field(default="idea")
    error_message: Optional[str] = None  # Error details if generation failed
    duration: Optional[float] = None  # Video duration in seconds

    # Engagement (as per TODO - like/dislike tracking)
    like_count: int = Field(default=0)
    dislike_count: int = Field(default=0)

    # Source paper reference (as per TODO)
    paper_id: Optional[int] = Field(default=None, foreign_key="paper.id")
    paper: Optional[Paper] = Relationship(back_populates="reels")

    user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    arxiv_id: Optional[str] = None  # Direct arxiv reference


class Comment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

    user_id: int = Field(foreign_key="user.id")
    user: User = Relationship(back_populates="comments")

    post_id: int = Field(foreign_key="post.id")
    post: Post = Relationship(back_populates="comments")


# --- Community Models (Reddit-style) ---


class Community(SQLModel, table=True):
    """Research communities (like subreddits)"""

    id: Optional[int] = Field(default=None, primary_key=True)
    # e.g., "MachineLearning", "Bioinformatics"
    name: str = Field(index=True, unique=True)
    display_name: str  # e.g., "Machine Learning"
    description: str
    icon_url: Optional[str] = None
    color: Optional[str] = Field(default=None)
    banner_url: Optional[str] = None
    member_count: int = Field(default=0)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Research topic/field (optional)
    # "Computer Science", "Biology", etc.
    research_field: Optional[str] = Field(default="General")
    tags: Optional[str] = Field(default="[]")  # JSON array of tags
    rules: Optional[str] = Field(default="[]")  # JSON array of community rules

    # Creator
    creator_id: Optional[int] = Field(default=None, foreign_key="user.id")

    # Relationships
    topics: List["Topic"] = Relationship(back_populates="community")
    discussions: List["Discussion"] = Relationship(back_populates="community")


class Topic(SQLModel, table=True):
    """Sub-topics within a community (like post flairs)"""

    id: Optional[int] = Field(default=None, primary_key=True)
    name: str  # "Paper Discussion", "Help Wanted", "Collaboration", "News"
    description: str
    color: str = Field(default="#3b82f6")  # Hex color for tag
    icon: Optional[str] = None  # Emoji or icon name

    community_id: int = Field(foreign_key="community.id")
    community: Community = Relationship(back_populates="topics")

    discussions: List["Discussion"] = Relationship(back_populates="topic")


class Discussion(SQLModel, table=True):
    """Discussion threads (like Reddit posts)"""

    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    content: str  # Main post content
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    # Engagement metrics
    upvotes: int = Field(default=0)
    downvotes: int = Field(default=0)
    views: int = Field(default=0)
    is_pinned: bool = Field(default=False)
    is_locked: bool = Field(default=False)

    # Type of discussion
    # "general", "question", "collaboration", "paper"
    discussion_type: str = Field(default="general")

    # Author
    author_id: int = Field(foreign_key="user.id")

    # Community and topic
    community_id: int = Field(foreign_key="community.id")
    community: Community = Relationship(back_populates="discussions")

    topic_id: Optional[int] = Field(default=None, foreign_key="topic.id")
    topic: Optional[Topic] = Relationship(back_populates="discussions")

    # Optional paper reference
    paper_id: Optional[int] = Field(default=None, foreign_key="paper.id")

    # Replies
    replies: List["DiscussionReply"] = Relationship(back_populates="discussion")


class DiscussionReply(SQLModel, table=True):
    """Replies to discussions (like Reddit comments)"""

    id: Optional[int] = Field(default=None, primary_key=True)
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    # Engagement
    upvotes: int = Field(default=0)
    downvotes: int = Field(default=0)

    # Author
    author_id: int = Field(foreign_key="user.id")

    # Discussion
    discussion_id: int = Field(foreign_key="discussion.id")
    discussion: Discussion = Relationship(back_populates="replies")

    # For nested replies (optional)
    parent_reply_id: Optional[int] = Field(
        default=None, foreign_key="discussionreply.id"
    )


class Vote(SQLModel, table=True):
    """Track user votes on discussions and replies"""

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    target_id: int  # discussion_id or reply_id
    target_type: str  # "discussion" or "reply"
    value: int  # 1 for upvote, -1 for downvote
    created_at: datetime = Field(default_factory=datetime.utcnow)


class CollaborationRequest(SQLModel, table=True):
    """Co-author and collaboration requests"""

    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    description: str
    research_field: str
    required_skills: Optional[str] = Field(default="[]")  # JSON array
    project_type: str  # "research", "paper", "experiment", "dataset", "review"
    duration: Optional[str] = None  # "1 month", "3 months", "ongoing"
    status: str = Field(default="open")  # "open", "in_progress", "closed"
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Creator
    creator_id: int = Field(foreign_key="user.id")

    # Optional link to community
    community_id: Optional[int] = Field(default=None, foreign_key="community.id")

    # Contact info
    contact_method: Optional[str] = None  # "email", "discord", "slack"
    contact_value: Optional[str] = None


class CommunityMembership(SQLModel, table=True):
    """Track user memberships in communities"""

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    community_id: int = Field(foreign_key="community.id")
    joined_at: datetime = Field(default_factory=datetime.utcnow)
    role: str = Field(default="member")  # "member", "moderator", "admin"


# --- User Following Models (LinkedIn-style) ---


class UserFollowing(SQLModel, table=True):
    """User following relationships - like LinkedIn connections"""

    id: Optional[int] = Field(default=None, primary_key=True)
    follower_id: int = Field(foreign_key="user.id")  # User who is following
    followed_id: int = Field(foreign_key="user.id")  # User being followed
    followed_at: datetime = Field(default_factory=datetime.utcnow)

    # Optional following categories for academic networking
    # "collaborator", "mentor", "peer", "general"
    relationship_type: str = Field(default="general")


class UserActivity(SQLModel, table=True):
    """Track user activities for notifications and feeds"""

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id")
    # "post_created", "discussion_created", "paper_published", "joined_community"
    activity_type: str
    activity_data: Optional[str] = Field(default="{}")  # JSON data about the activity
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Reference IDs based on activity type
    # Could be post_id, discussion_id, community_id, etc.
    reference_id: Optional[int] = None
    community_id: Optional[int] = Field(default=None, foreign_key="community.id")


class Notification(SQLModel, table=True):
    """User notifications for followed users' activities"""

    id: Optional[int] = Field(default=None, primary_key=True)
    # User receiving the notification
    user_id: int = Field(foreign_key="user.id")
    # User who triggered the notification
    sender_id: int = Field(foreign_key="user.id")
    # "new_post", "new_discussion", "follow_back", "community_activity"
    notification_type: str
    title: str
    message: str
    is_read: bool = Field(default=False)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Optional reference data
    reference_id: Optional[int] = None
    reference_type: Optional[str] = None  # "post", "discussion", "community"


class UserCategoryPreference(SQLModel, table=True):
    """Track user preferences for arXiv categories based on interactions"""

    __tablename__ = "user_category_preference"

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    category_code: str = Field(foreign_key="category.code", index=True)
    # Minimum score is 1.0, updated by interactions
    score: float = Field(default=1.0)
    # Total interactions with this category
    interaction_count: int = Field(default=0)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    # Relationships
    user: Optional[User] = Relationship(back_populates="category_preferences")
    category: Optional[Category] = Relationship(back_populates="user_preferences")
