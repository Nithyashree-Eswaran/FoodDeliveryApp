# 🍔 Food Delivery Microservices Application

A scalable food delivery platform built with microservices architecture, featuring multiple backend services, API Gateway, and load balancing.

## 🏗️ Architecture Overview

```
┌─────────────┐     ┌─────────────────────────────────────────────────┐
│             │     │  ┌───────────────┐        ┌─────────────────┐  │
│  Frontend   │────▶│  │    Nginx      │◀──────▶│  Backend 1      │  │
│  (React)    │     │  │  Load Balancer│        │  (Node.js)      │  │
│             │     │  └───────┬───────┘        └────────┬────────┘  │
└─────────────┘     │         │                           │           │
                    │         │                           │           │
                    │         │                           ▼           │
                    │         │                  ┌─────────────────┐  │
                    │         └─────────────────▶│  Backend 2      │  │
                    │                            │  (Python)       │  │
                    └────────────────────────────┴─────────────────┘──┘
```

## 🚀 Features

- **Microservices Architecture**
  - Independent, scalable services
  - Fault isolation
  - Technology diversity (Node.js + Python)

- **API Gateway Pattern**
  - Single entry point for frontend
  - Request routing and aggregation
  - Authentication and authorization

- **Load Balancing**
  - Nginx round-robin load balancing
  - High availability
  - Fault tolerance

- **Frontend**
  - Modern React.js SPA
  - Responsive design
  - Real-time order tracking

## 🛠️ Tech Stack

- **Frontend**: React.js
- **Backend 1 (API Gateway + Order Service)**: Node.js, Express
- **Backend 2 (Payment & Delivery Service)**: Python, Flask
- **Load Balancer**: Nginx
- **Databases**: 
  - MongoDB for Order Service
  - PostgreSQL for Payment Service
- **Containerization**: Docker
- **Orchestration**: Docker Compose

## 🏃‍♂️ Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js (v16+)
- Python (3.8+)
- npm or yarn

### Local Development

1. Clone the repository
2. Run `docker-compose up --build`
3. Access the application at `http://localhost:3000`

## 📚 Documentation

- [API Documentation](./docs/API.md)
- [Architecture Decision Records](./docs/ADR/)
- [Deployment Guide](./docs/DEPLOYMENT.md)

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
