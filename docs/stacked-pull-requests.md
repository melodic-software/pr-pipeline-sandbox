# Stacked pull requests

A stack is a chain of small, dependent pull requests. Each one builds on the one below it.

## Create a stack

1. Push one branch for each step. Base each branch on the one below it.
2. Link them from bottom to top: `gh stack link <bottom> <middle> <top>`.

## Change a lower step

Push to the lower branch first. Then bring the change into every branch above it.
