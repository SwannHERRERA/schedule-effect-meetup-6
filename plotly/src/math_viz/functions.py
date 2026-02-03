"""Mathematical functions for visualization."""

import numpy as np


def fibonacci(n: int = 20, max_x: float = 10.0) -> tuple[np.ndarray, np.ndarray]:
    """Generate Fibonacci sequence.
    
    Args:
        n: Number of terms to generate
        max_x: Maximum x value (scales indices to this range)
        
    Returns:
        Tuple of (indices, fibonacci_values)
    """
    if n < 1:
        return np.array([]), np.array([])
    
    # Use Python's arbitrary precision integers to avoid overflow
    fib_sequence = [0] * n
    fib_sequence[0] = 0
    if n > 1:
        fib_sequence[1] = 1
        for i in range(2, n):
            fib_sequence[i] = fib_sequence[i-1] + fib_sequence[i-2]
    
    # Scale indices to range [0, max_x]
    indices = np.linspace(0, max_x, n)
    return indices, np.array(fib_sequence, dtype=object)


def exponential(n: int = 20, max_x: float = 10.0) -> tuple[np.ndarray, np.ndarray]:
    """Generate exponential function values.
    
    Args:
        n: Number of points to generate
        max_x: Maximum x value for the range
        
    Returns:
        Tuple of (x_values, exp_values)
    """
    x = np.linspace(0, max_x, n)
    y = np.exp(x)
    return x, y


def linear(n: int = 20, slope: float = 1.0, intercept: float = 0.0, max_x: float = 10.0) -> tuple[np.ndarray, np.ndarray]:
    """Generate linear function values.
    
    Args:
        n: Number of points to generate
        slope: Slope of the line (m in y = mx + b)
        intercept: Y-intercept (b in y = mx + b)
        max_x: Maximum x value for the range
        
    Returns:
        Tuple of (x_values, y_values)
    """
    x = np.linspace(0, max_x, n)
    y = slope * x + intercept
    return x, y
