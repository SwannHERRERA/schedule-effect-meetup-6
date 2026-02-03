"""Plotly visualization with Catppuccin Mocha theme."""

import plotly.graph_objects as go
from plotly.subplots import make_subplots
import numpy as np

from math_viz.functions import exponential, fibonacci, linear


# Catppuccin Mocha color palette
CATPPUCCIN_MOCHA = {
    "rosewater": "#f5e0dc",
    "flamingo": "#f2cdcd",
    "pink": "#f5c2e7",
    "mauve": "#cba6f7",
    "red": "#f38ba8",
    "maroon": "#eba0ac",
    "peach": "#fab387",
    "yellow": "#f9e2af",
    "green": "#a6e3a1",
    "teal": "#94e2d5",
    "sky": "#89dceb",
    "sapphire": "#74c7ec",
    "blue": "#89b4fa",
    "lavender": "#b4befe",
    "text": "#cdd6f4",
    "subtext1": "#bac2de",
    "subtext0": "#a6adc8",
    "overlay2": "#9399b2",
    "overlay1": "#7f849c",
    "overlay0": "#6c7086",
    "surface2": "#585b70",
    "surface1": "#45475a",
    "surface0": "#313244",
    "base": "#1e1e2e",
    "mantle": "#181825",
    "crust": "#11111b",
}


def create_plots(
    n: int = 20,
    connected: bool = False,
    show_fibonacci: bool = True,
    show_exponential: bool = True,
    show_linear: bool = True,
    max_x: float = 10.0,
) -> go.Figure:
    """Create plots for mathematical functions with Catppuccin Mocha theme.
    
    Args:
        n: Number of points to generate for each function
        connected: If True, connect points with lines; if False, show only markers
        show_fibonacci: Whether to include Fibonacci plot
        show_exponential: Whether to include exponential plot
        show_linear: Whether to include linear plot
        max_x: Maximum x value for all functions (default: 10.0)
        
    Returns:
        Plotly Figure object with subplots
    """
    # Determine which plots to show
    plots_to_show = []
    if show_fibonacci:
        plots_to_show.append("fibonacci")
    if show_exponential:
        plots_to_show.append("exponential")
    if show_linear:
        plots_to_show.append("linear")
    
    if not plots_to_show:
        raise ValueError("At least one function must be selected")
    
    # Create subplots - vertical stack
    fig = make_subplots(
        rows=len(plots_to_show),
        cols=1,
        subplot_titles=[f"{name.title()} Function" for name in plots_to_show],
        vertical_spacing=0.1,
    )
    
    # Set mode based on connected parameter
    mode = "lines+markers" if connected else "markers"
    
    # Color mapping for each function
    colors = {
        "fibonacci": CATPPUCCIN_MOCHA["mauve"],
        "exponential": CATPPUCCIN_MOCHA["peach"],
        "linear": CATPPUCCIN_MOCHA["teal"],
    }
    
    row = 1
    
    # Add Fibonacci plot
    if show_fibonacci:
        x_fib, y_fib = fibonacci(n, max_x=max_x)
        fig.add_trace(
            go.Scatter(
                x=x_fib,
                y=y_fib,
                mode=mode,
                name="Fibonacci",
                marker=dict(
                    color=colors["fibonacci"],
                    size=10,
                    line=dict(width=1, color=CATPPUCCIN_MOCHA["base"]),
                ),
                line=dict(width=2, color=colors["fibonacci"]) if connected else None,
            ),
            row=row,
            col=1,
        )
        row += 1

    # Add Exponential plot
    if show_exponential:
        x_exp, y_exp = exponential(n, max_x=max_x)
        fig.add_trace(
            go.Scatter(
                x=x_exp,
                y=y_exp,
                mode=mode,
                name="Exponential (e^x)",
                marker=dict(
                    color=colors["exponential"],
                    size=10,
                    line=dict(width=1, color=CATPPUCCIN_MOCHA["base"]),
                ),
                line=dict(width=2, color=colors["exponential"]) if connected else None,
            ),
            row=row,
            col=1,
        )
        row += 1

    # Add Linear plot
    if show_linear:
        x_lin, y_lin = linear(n, slope=1.0, intercept=0.0, max_x=max_x)
        fig.add_trace(
            go.Scatter(
                x=x_lin,
                y=y_lin,
                mode=mode,
                name="Linear (y = x)",
                marker=dict(
                    color=colors["linear"],
                    size=10,
                    line=dict(width=1, color=CATPPUCCIN_MOCHA["base"]),
                ),
                line=dict(width=2, color=colors["linear"]) if connected else None,
            ),
            row=row,
            col=1,
        )
    
    # Apply Catppuccin Mocha theme
    fig.update_layout(
        title=dict(
            text="Mathematical Functions Visualization",
            font=dict(
                color=CATPPUCCIN_MOCHA["text"],
                size=24,
            ),
            x=0.5,
        ),
        paper_bgcolor=CATPPUCCIN_MOCHA["base"],
        plot_bgcolor=CATPPUCCIN_MOCHA["mantle"],
        font=dict(
            color=CATPPUCCIN_MOCHA["text"],
            family="Arial, sans-serif",
        ),
        showlegend=False,
        # Square aspect ratio for each subplot
        width=600,
        height=600 * len(plots_to_show),
        margin=dict(l=60, r=40, t=80, b=60),
    )

    # Update axes with Catppuccin colors - hide grid
    fig.update_xaxes(
        showgrid=False,
        linecolor=CATPPUCCIN_MOCHA["overlay0"],
        tickfont=dict(color=CATPPUCCIN_MOCHA["subtext1"]),
        title_font=dict(color=CATPPUCCIN_MOCHA["subtext0"]),
        range=[0, max_x],
    )

    fig.update_yaxes(
        showgrid=False,
        linecolor=CATPPUCCIN_MOCHA["overlay0"],
        tickfont=dict(color=CATPPUCCIN_MOCHA["subtext1"]),
        title_font=dict(color=CATPPUCCIN_MOCHA["subtext0"]),
        range=[0, 100],
    )
    
    # Update subplot titles color
    for annotation in fig["layout"]["annotations"]:
        annotation["font"]["color"] = CATPPUCCIN_MOCHA["text"]
    
    return fig


def save_plot(
    fig: go.Figure,
    filename: str = "math_functions.html",
    auto_open: bool = True,
) -> None:
    """Save the plot to an HTML file.
    
    Args:
        fig: Plotly Figure object
        filename: Output filename
        auto_open: Whether to automatically open the file in browser
    """
    fig.write_html(filename, auto_open=auto_open)


def create_single_plot(
    func_name: str,
    n: int = 20,
    connected: bool = False,
    max_x: float = 10.0,
    max_y: float = 100.0,
) -> go.Figure:
    """Create a single function plot (square format, no main title).
    
    Args:
        func_name: Name of the function ('fibonacci', 'exponential', or 'linear')
        n: Number of points to generate
        connected: If True, connect points with lines
        max_x: Maximum x value
        max_y: Maximum y value
        
    Returns:
        Plotly Figure object with single subplot
    """
    # Color mapping
    colors = {
        "fibonacci": CATPPUCCIN_MOCHA["mauve"],
        "exponential": CATPPUCCIN_MOCHA["peach"],
        "linear": CATPPUCCIN_MOCHA["teal"],
    }
    
    # Get data based on function name
    if func_name == "fibonacci":
        x, y = fibonacci(n, max_x=max_x)
        title = "Fibonacci Function"
        color = colors["fibonacci"]
    elif func_name == "exponential":
        x, y = exponential(n, max_x=max_x)
        title = "Exponential Function"
        color = colors["exponential"]
    elif func_name == "linear":
        x, y = linear(n, slope=1.0, intercept=0.0, max_x=max_x)
        title = "Linear Function"
        color = colors["linear"]
    else:
        raise ValueError(f"Unknown function: {func_name}")
    
    # Set mode
    mode = "lines+markers" if connected else "markers"
    
    # Create single subplot figure
    fig = go.Figure()
    
    fig.add_trace(
        go.Scatter(
            x=x,
            y=y,
            mode=mode,
            marker=dict(
                color=color,
                size=12,
                line=dict(width=1, color=CATPPUCCIN_MOCHA["base"]),
            ),
            line=dict(width=2, color=color) if connected else None,
        )
    )
    
    # Apply Catppuccin Mocha theme - square format, only subplot title
    fig.update_layout(
        title=dict(
            text=title,
            font=dict(
                color=CATPPUCCIN_MOCHA["text"],
                size=20,
            ),
            x=0.5,
        ),
        paper_bgcolor=CATPPUCCIN_MOCHA["base"],
        plot_bgcolor=CATPPUCCIN_MOCHA["mantle"],
        font=dict(
            color=CATPPUCCIN_MOCHA["text"],
            family="Arial, sans-serif",
        ),
        showlegend=False,
        # Square format
        width=600,
        height=600,
        margin=dict(l=60, r=40, t=60, b=60),
    )
    
    # Update axes
    fig.update_xaxes(
        showgrid=False,
        linecolor=CATPPUCCIN_MOCHA["overlay0"],
        tickfont=dict(color=CATPPUCCIN_MOCHA["subtext1"]),
        title_font=dict(color=CATPPUCCIN_MOCHA["subtext0"]),
        range=[0, max_x],
    )
    
    fig.update_yaxes(
        showgrid=False,
        linecolor=CATPPUCCIN_MOCHA["overlay0"],
        tickfont=dict(color=CATPPUCCIN_MOCHA["subtext1"]),
        title_font=dict(color=CATPPUCCIN_MOCHA["subtext0"]),
        range=[0, max_y],
    )
    
    return fig


def save_individual_plots(
    n: int = 20,
    connected: bool = False,
    max_x: float = 10.0,
    max_y: float = 100.0,
    output_dir: str = ".",
    format: str = "png",
    scale: int = 2,
) -> list[str]:
    """Save each function as a separate square image.
    
    Args:
        n: Number of points to generate
        connected: If True, connect points with lines
        max_x: Maximum x value
        max_y: Maximum y value
        output_dir: Directory to save images
        format: Image format ('png', 'jpeg', 'svg', 'pdf')
        scale: Scale factor for image resolution
        
    Returns:
        List of saved filenames
    """
    import os
    
    functions = ["fibonacci", "exponential", "linear"]
    saved_files = []
    
    for func_name in functions:
        fig = create_single_plot(
            func_name=func_name,
            n=n,
            connected=connected,
            max_x=max_x,
            max_y=max_y,
        )
        
        filename = os.path.join(output_dir, f"{func_name}.{format}")
        fig.write_image(filename, scale=scale)
        saved_files.append(filename)
        print(f"✓ Saved: {filename}")
    
    return saved_files
