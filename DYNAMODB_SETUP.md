# Genie Portal - DynamoDB Integration

This document explains how to set up and use the DynamoDB database integration for the Genie Portal.

## Prerequisites

- Docker and Docker Compose installed
- Node.js 18+ installed

## Quick Start

### 1. Start DynamoDB Local

```bash
# Start DynamoDB local instance
npm run db:start

# Initialize the database tables
npm run db:init

# Start the application
npm run dev
```

### 2. Access DynamoDB Admin (Optional)

```bash
# Start DynamoDB Admin UI
npm run db:admin
```

Then open http://localhost:8001 to view and manage your DynamoDB tables.

### 3. Stop DynamoDB

```bash
npm run db:stop
```

## Database Tables

The following tables are created automatically:

- `genie-interview-history` - Stores interview session history
- `genie-question-banks` - Stores generated question banks
- `genie-resume-data` - Stores resume analysis data
- `genie-attendance` - Stores attendance records
- `genie-practice-progress` - Stores practice module progress
- `genie-interview-settings` - Stores interview configuration settings

## Data Migration

The application automatically migrates data from localStorage to DynamoDB:

1. **On first load**: Data is read from DynamoDB first
2. **If DynamoDB fails**: Falls back to localStorage
3. **On save**: Data is saved to both DynamoDB and localStorage (as backup)

## API Endpoints

The following API endpoints are available for database operations:

### Interview History
- `GET /api/db/interview-history/:userId` - Get all interview history
- `GET /api/db/interview-history/:userId/:interviewId` - Get specific interview
- `POST /api/db/interview-history` - Save interview history
- `DELETE /api/db/interview-history/:userId/:interviewId` - Delete interview

### Question Banks
- `GET /api/db/question-banks/:userId` - Get all question banks
- `GET /api/db/question-banks/:userId/:sessionId` - Get specific question bank
- `POST /api/db/question-banks` - Save question bank

### Resume Data
- `GET /api/db/resume-data/:userId` - Get resume data
- `POST /api/db/resume-data` - Save resume data

### Attendance
- `GET /api/db/attendance/:userId` - Get all attendance records
- `POST /api/db/attendance` - Save attendance record

### Practice Progress
- `GET /api/db/practice-progress/:userId` - Get all practice progress
- `POST /api/db/practice-progress` - Save practice progress

### Interview Settings
- `GET /api/db/interview-settings/:userId` - Get interview settings
- `POST /api/db/interview-settings` - Save interview settings

## Configuration

The DynamoDB connection is configured in `backend/db.js`:

```javascript
const client = new DynamoDBClient({
  region: "us-east-1",
  endpoint: "http://localhost:8000",
  credentials: {
    accessKeyId: "local",
    secretAccessKey: "local",
  },
});
```

For production, update these values with your AWS credentials and region.

## Troubleshooting

### DynamoDB connection failed

1. Make sure DynamoDB is running: `npm run db:start`
2. Check if port 8000 is available
3. Verify Docker is running

### Tables not created

Run `npm run db:init` to create the tables manually.

### Data not saving

Check the browser console for errors. The application will fall back to localStorage if DynamoDB is unavailable.

## Production Deployment

For production, you'll need to:

1. Create DynamoDB tables in AWS
2. Update `backend/db.js` with AWS credentials
3. Remove the local endpoint configuration
4. Set up proper IAM roles for your application

Example production configuration:

```javascript
const client = new DynamoDBClient({
  region: "us-east-1",
  // Remove endpoint for production
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});
```

## File Structure

- `docker-compose.yml` - Docker Compose configuration for DynamoDB
- `backend/db.js` - DynamoDB client and operations
- `backend/init-db.js` - Database initialization script
- `frontend/src/dbApi.js` - Frontend API client for database operations
- `frontend/src/dbHelpers.js` - Helper functions for data operations
