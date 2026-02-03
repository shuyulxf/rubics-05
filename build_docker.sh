#!/bin/bash
NAMESPACE="${1:-codebase_b1693_app}"

# Build the main app container
docker build -t "$NAMESPACE" .