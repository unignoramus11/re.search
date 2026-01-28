"""
Utility to check available Gemini models for the configured API key
"""
from google import genai
from .api_key_manager import gemini_key_manager


def list_available_models():
    """List all available Gemini models for the configured API key"""
    if not gemini_key_manager.has_keys():
        return {"error": "No API key configured"}

    try:
        api_key = gemini_key_manager.get_key()
        client = genai.Client(api_key=api_key)

        models = []
        for model in client.models.list():
            if 'generateContent' in (model.supported_actions or []):
                models.append({
                    "name": model.name,
                    "display_name": model.display_name,
                    "description": model.description,
                    "supported_methods": model.supported_actions
                })

        return {
            "success": True,
            "count": len(models),
            "models": models
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


def get_best_model():
    """Get the best available text generation model (not TTS)"""
    if not gemini_key_manager.has_keys():
        raise ValueError("No Gemini API key configured")

    try:
        api_key = gemini_key_manager.get_key()
        client = genai.Client(api_key=api_key)

        # Preferred models for TEXT generation (exclude TTS models)
        preferred_models = [
            "models/gemini-2.5-flash",
            "models/gemini-2.5-flash-lite",
            "models/gemini-2.5-pro"
        ]

        # Get available models
        available_models = []
        for model in client.models.list():
            if 'generateContent' in (model.supported_actions or []):
                available_models.append(model.name)

        print(f"Available models: {available_models}")

        # Find first preferred model that's available
        for preferred in preferred_models:
            if preferred in available_models:
                print(f"Selected model: {preferred}")
                return preferred

        # Fallback to first available model
        if available_models:
            print(f"Using fallback model: {available_models[0]}")
            return available_models[0]

        raise ValueError("No compatible models found")

    except Exception as e:
        print(f"Error getting best model: {str(e)}")
        raise


def get_best_tts_model():
    """Get the best available TTS model for audio generation"""
    if not gemini_key_manager.has_keys():
        raise ValueError("No Gemini API key configured")

    try:
        api_key = gemini_key_manager.get_key()
        client = genai.Client(api_key=api_key)

        # Preferred TTS models
        preferred_tts_models = [
            "models/gemini-2.5-flash-preview-tts",
            "models/gemini-2.5-pro-preview-tts",
        ]

        # Get available models
        available_models = []
        for model in client.models.list():
            if 'generateContent' in (model.supported_actions or []):
                available_models.append(model.name)

        # Find first preferred TTS model that's available
        for preferred in preferred_tts_models:
            if preferred in available_models:
                print(f"Selected TTS model: {preferred}")
                return preferred

        print("No TTS model available, will use gTTS fallback")
        return None

    except Exception as e:
        print(f"Error getting TTS model: {str(e)}")
        return None
