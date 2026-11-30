#!/bin/bash

echo "Starting Genie Portal..."
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "ERROR: .env file not found!"
    echo "Please create a .env file with your PERPLEXITY_API_KEY."
    echo "Example: PERPLEXITY_API_KEY=\"your-api-key-here\""
    exit 1
fi

# Check if node_modules exists
if [ ! -d node_modules ]; then
    echo "Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "ERROR: Failed to install dependencies!"
        exit 1
    fi
fi

echo "Starting server..."
npm run dev
