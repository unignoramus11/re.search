"""
API Key Manager for rotating multiple API keys to avoid rate limiting.
Supports round-robin rotation across multiple keys.
"""

import os
from typing import List
from dotenv import load_dotenv
import threading
from pathlib import Path

# Load .env from multiple possible locations
# 1. Try project root (when running in Docker)
root_env = Path(__file__).parent.parent / '.env'
if root_env.exists():
    load_dotenv(root_env)

# 2. Try backend directory (when running locally)
backend_dir = Path(__file__).parent
env_path = backend_dir / '.env'
if env_path.exists():
    load_dotenv(env_path)


class APIKeyManager:
    """Manages multiple API keys with round-robin rotation"""
    
    def __init__(self, key_prefix: str):
        """
        Initialize API key manager.
        
        Args:
            key_prefix: Environment variable prefix (e.g., 'GEMINI_API_KEY' or 'REPLICATE_API_KEY')
        """
        self.key_prefix = key_prefix
        self.keys: List[str] = self._load_keys()
        self.current_index = 0
        self.lock = threading.Lock()
        
    def _load_keys(self) -> List[str]:
        """Load all API keys from environment variables"""
        keys = []
        
        # Check for single key (GEMINI_API_KEY)
        single_key = os.getenv(self.key_prefix)
        if single_key:
            keys.append(single_key)
        
        # Check for numbered keys (GEMINI_API_KEY_1, GEMINI_API_KEY_2, etc.)
        index = 1
        while True:
            key = os.getenv(f"{self.key_prefix}_{index}")
            if not key:
                break
            keys.append(key)
            index += 1
        
        return keys
    
    def get_key(self) -> str:
        """
        Get next API key using round-robin rotation.
        
        Returns:
            API key string
            
        Raises:
            ValueError: If no API keys are configured
        """
        if not self.keys:
            raise ValueError(f"No API keys found for {self.key_prefix}. Please configure in .env file.")
        
        with self.lock:
            key = self.keys[self.current_index]
            self.current_index = (self.current_index + 1) % len(self.keys)
            return key
    
    def get_all_keys(self) -> List[str]:
        """Get all available keys"""
        return self.keys.copy()
    
    def has_keys(self) -> bool:
        """Check if any keys are configured"""
        return len(self.keys) > 0
    
    def key_count(self) -> int:
        """Get number of configured keys"""
        return len(self.keys)


# Global instances
gemini_key_manager = APIKeyManager("GEMINI_API_KEY")
