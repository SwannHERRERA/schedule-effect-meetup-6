# Math Visualization

A Python project showcasing mathematical functions (Fibonacci, Exponential, Linear) with interactive Plotly visualizations using the Catppuccin Mocha theme.

## Features

- **Fibonacci Sequence**: Discrete scatter plot showing exponential growth pattern
- **Exponential Function**: Normalized e^x curve to prevent overflow
- **Linear Function**: Simple y = x line
- **Catppuccin Mocha Theme**: Beautiful dark theme with carefully selected colors
- **Configurable Display**: Choose between connected lines or discrete markers
- **Vertical Stack Layout**: Three separate subplots for clear visualization

## Installation

```bash
uv sync
```

## Usage

```bash
# Default: discrete markers, all functions
uv run python main.py

# Connected lines
uv run python main.py --connected

# Show only specific functions
uv run python main.py --fibonacci-only
uv run python main.py --exponential-only
uv run python main.py --linear-only

# Custom number of points
uv run python main.py -n 50

# Custom output file
uv run python main.py -o my_plot.html

# Don't auto-open browser
uv run python main.py --no-open
```

## Project Structure

```
plotly/
├── pyproject.toml          # Project configuration
├── src/
│   └── math_viz/
│       ├── __init__.py
│       ├── functions.py     # Mathematical functions
│       └── plotter.py       # Plotly visualization
├── main.py                  # Entry point
└── README.md
```

## Dependencies

- plotly >= 5.18.0
- numpy >= 1.24.0
