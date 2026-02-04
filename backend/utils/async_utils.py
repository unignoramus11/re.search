import asyncio
import functools
from typing import TypeVar, Callable, Any

T = TypeVar("T")

async def run_sync(func: Callable[..., T], *args, **kwargs) -> T:
    """
    Run a synchronous function in the default ThreadPoolExecutor.
    Useful for wrapping blocking I/O or CPU-bound tasks in async endpoints.
    """
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(None, functools.partial(func, *args, **kwargs))
