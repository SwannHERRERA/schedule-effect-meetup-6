#!/usr/bin/env python3
"""Main entry point for mathematical function visualization."""

import argparse
import sys

from math_viz.plotter import create_combined_plot, create_plots, create_sequential_plot, save_individual_plots, save_plot


def main():
    """Main function to generate and display mathematical function plots."""
    parser = argparse.ArgumentParser(
        description="Visualize mathematical functions with Catppuccin Mocha theme"
    )
    parser.add_argument(
        "-n",
        "--points",
        type=int,
        default=20,
        help="Number of points to generate (default: 20)",
    )
    parser.add_argument(
        "--max-x",
        type=float,
        default=10.0,
        help="Maximum x value for all functions (default: 10.0)",
    )
    parser.add_argument(
        "-c",
        "--connected",
        action="store_true",
        help="Connect points with lines (default: discrete markers only)",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=str,
        default="math_functions.html",
        help="Output HTML filename (default: math_functions.html)",
    )
    parser.add_argument(
        "--no-open",
        action="store_true",
        help="Don't automatically open the browser",
    )
    parser.add_argument(
        "--fibonacci-only",
        action="store_true",
        help="Show only Fibonacci function",
    )
    parser.add_argument(
        "--exponential-only",
        action="store_true",
        help="Show only exponential function",
    )
    parser.add_argument(
        "--linear-only",
        action="store_true",
        help="Show only linear function",
    )
    parser.add_argument(
        "--save-images",
        action="store_true",
        help="Save each function as separate square images (PNG)",
    )
    parser.add_argument(
        "--image-format",
        type=str,
        default="png",
        choices=["png", "jpeg", "svg", "pdf"],
        help="Image format for individual plots (default: png)",
    )
    parser.add_argument(
        "--max-y",
        type=float,
        default=100.0,
        help="Maximum y value for plots (default: 100.0)",
    )
    parser.add_argument(
        "--combine",
        nargs="+",
        choices=["fibonacci", "exponential", "linear"],
        help="Combine specific functions (e.g., --combine fibonacci linear)",
    )
    parser.add_argument(
        "--combine-layout",
        type=str,
        default="overlay",
        choices=["overlay", "vertical"],
        help="Layout for combined functions: 'overlay' (merged) or 'vertical' (stacked)",
    )
    parser.add_argument(
        "--sequential",
        nargs="+",
        metavar="FUNC:RANGE",
        help="Sequential functions with ranges (e.g., --sequential fibonacci:4 linear:10)",
    )

    args = parser.parse_args()

    # Determine which functions to show
    show_fibonacci = True
    show_exponential = True
    show_linear = True

    if args.fibonacci_only:
        show_exponential = False
        show_linear = False
    elif args.exponential_only:
        show_fibonacci = False
        show_linear = False
    elif args.linear_only:
        show_fibonacci = False
        show_exponential = False

    print(f"Generating plots with {args.points} points...")
    print(f"Max x value: {args.max_x}")
    print(f"Max y value: {args.max_y}")
    print(f"Mode: {'Connected' if args.connected else 'Discrete markers'}")
    print(f"Functions: Fibonacci={show_fibonacci}, Exponential={show_exponential}, Linear={show_linear}")

    try:
        if args.sequential:
            # Parse sequential function definitions
            func_sequence = []
            for item in args.sequential:
                if ":" in item:
                    func_name, range_end = item.split(":")
                    func_sequence.append((func_name, float(range_end)))
                else:
                    print(f"Error: Invalid format '{item}'. Use FUNC:RANGE (e.g., fibonacci:4)", file=sys.stderr)
                    sys.exit(1)
            
            print(f"\nCreating sequential plot: {func_sequence}")
            
            fig = create_sequential_plot(
                func_sequence=func_sequence,
                n=args.points,
                connected=args.connected,
                max_y=None,  # Auto-scale y-axis for sequential plots
            )
            
            # Save as image
            func_names = "_".join([name for name, _ in func_sequence])
            output_file = f"sequential_{func_names}.png"
            fig.write_image(output_file, scale=2)
            print(f"✓ Sequential plot saved to: {output_file}")
            
        elif args.combine:
            # Create combined plot with specific functions
            print(f"\nCombining functions: {', '.join(args.combine)}")
            print(f"Layout: {args.combine_layout}")
            
            fig = create_combined_plot(
                func_names=args.combine,
                n=args.points,
                connected=args.connected,
                max_x=args.max_x,
                max_y=args.max_y,
                layout=args.combine_layout,
            )
            
            # Save as image
            output_file = f"combined_{'_'.join(args.combine)}.png"
            fig.write_image(output_file, scale=2)
            print(f"✓ Combined plot saved to: {output_file}")
            
        elif args.save_images:
            # Save individual square images
            print("\nSaving individual function images...")
            saved_files = save_individual_plots(
                n=args.points,
                connected=args.connected,
                max_x=args.max_x,
                max_y=args.max_y,
                format=args.image_format,
                scale=2,
            )
            print(f"\n✓ Saved {len(saved_files)} images")
        else:
            # Create combined HTML plot
            fig = create_plots(
                n=args.points,
                connected=args.connected,
                show_fibonacci=show_fibonacci,
                show_exponential=show_exponential,
                show_linear=show_linear,
                max_x=args.max_x,
            )

            # Save to HTML
            save_plot(fig, filename=args.output, auto_open=not args.no_open)
            print(f"✓ Plot saved to: {args.output}")

    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
