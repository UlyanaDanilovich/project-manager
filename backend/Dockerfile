FROM node:18-alpine

WORKDIR /app

# Копируем манифесты зависимостей
COPY package*.json ./

# Устанавливаем ВСЕ зависимости (включая devDependencies, такие как nodemon)
RUN npm install

# Копируем исходный код
COPY . .

EXPOSE 5000

# Запускаем скрипт разработки из вашего package.json
CMD ["npm", "run", "dev"]