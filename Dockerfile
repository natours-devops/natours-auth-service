FROM node:22-alpine

RUN apk upgrade --no-cache

RUN npm install -g npm@12.2.3

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

USER node

COPY --chown=node:node . . 

EXPOSE 3001

CMD ["node", "server.js"]