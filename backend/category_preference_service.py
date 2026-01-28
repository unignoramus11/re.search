"""
Category Preference Service
Handles user category preference tracking and updates based on interactions.
"""

from typing import List, Optional
from sqlmodel import Session, select
from datetime import datetime
import json

from .models import User, UserCategoryPreference, Paper, Category


def update_category_preferences(
    user_id: int,
    paper: Paper,
    interaction_type: str,
    session: Session
) -> None:
    """
    Update user's category preferences based on interaction with a paper.
    
    Args:
        user_id: The user's ID
        paper: The paper being interacted with
        interaction_type: "like" (+1) or "dislike" (-1)
        session: Database session
    """
    # Parse all categories from the paper
    categories = []
    if paper.categories:
        try:
            categories = json.loads(paper.categories)
        except:
            categories = []
    
    # Fallback to primary category if no categories array
    if not categories and paper.category_code:
        categories = [paper.category_code]
    
    # Determine score change
    score_change = 1.0 if interaction_type == "like" else -1.0
    
    # Update each category
    for category_code in categories:
        # Ensure category exists
        category = session.exec(
            select(Category).where(Category.code == category_code)
        ).first()
        
        if not category:
            # Create category if it doesn't exist
            category = Category(code=category_code, name=category_code)
            session.add(category)
            session.flush()
        
        # Get or create user preference for this category
        preference = session.exec(
            select(UserCategoryPreference).where(
                UserCategoryPreference.user_id == user_id,
                UserCategoryPreference.category_code == category_code
            )
        ).first()
        
        if preference:
            # Update existing preference
            preference.score = max(1.0, preference.score + score_change)
            preference.interaction_count += 1
            preference.updated_at = datetime.utcnow()
        else:
            # Create new preference (starts at 1.0 + change)
            initial_score = max(1.0, 1.0 + score_change)
            preference = UserCategoryPreference(
                user_id=user_id,
                category_code=category_code,
                score=initial_score,
                interaction_count=1,
                updated_at=datetime.utcnow()
            )
            session.add(preference)
    
    session.commit()


def get_user_preferences(
    user_id: int,
    session: Session
) -> List[UserCategoryPreference]:
    """Get all category preferences for a user."""
    statement = select(UserCategoryPreference).where(
        UserCategoryPreference.user_id == user_id
    )
    return list(session.exec(statement).all())


def get_category_score(
    user_id: int,
    category_code: str,
    session: Session
) -> float:
    """Get user's score for a specific category."""
    preference = session.exec(
        select(UserCategoryPreference).where(
            UserCategoryPreference.user_id == user_id,
            UserCategoryPreference.category_code == category_code
        )
    ).first()
    
    return preference.score if preference else 1.0


def reset_user_preferences(
    user_id: int,
    session: Session
) -> None:
    """Reset all preferences for a user (for testing/debugging)."""
    preferences = session.exec(
        select(UserCategoryPreference).where(
            UserCategoryPreference.user_id == user_id
        )
    ).all()
    
    for pref in preferences:
        session.delete(pref)
    
    session.commit()
