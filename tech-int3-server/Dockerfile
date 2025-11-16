FROM node:20-alpine
WORKDIR /app

# Install dependencies using npm (server uses package-lock.json)
COPY package.json package-lock.json ./
RUN npm ci

# Copy source
COPY . .

EXPOSE 3001

CMD ["npm", "start"]