FROM node:22-alpine AS base

# Required by Prisma Query Engine on Alpine Linux
RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

# Install dependencies and generate Prisma Client
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# Copy application source and build Next.js
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Pushes Prisma schema to DB (PostgreSQL) and starts Next.js server
CMD ["npm", "run", "start"]
