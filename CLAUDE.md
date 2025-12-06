# CLAUDE.md - NestJS E-commerce Backend

## Project Overview

This is a **NestJS 11 e-commerce backend API** built with TypeScript. It provides a complete e-commerce solution with:
- Product catalog with categories, attributes, and search
- User authentication with JWT and 2FA support
- Shopping cart and wishlist functionality
- Order processing with multiple payment integrations (Stripe, PayPal)
- Dropshipping support with supplier management
- Customer support ticket system
- Review and rating system
- Promotion/discount code system

**Tech Stack:** NestJS 11, TypeScript 5.1, PostgreSQL, Prisma ORM, Redis, JWT/Passport

---

## Quick Start

```bash
# Install dependencies
npm install

# Start PostgreSQL (via Docker)
docker-compose up -d

# Apply database migrations
npx prisma migrate dev

# Generate Prisma client
npx prisma generate

# Start development server
npm run start:dev
```

**Environment:** Copy `.env.example` to `.env` and configure required variables (see Configuration section).

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         main.ts                                  │
│  (Bootstrap: ValidationPipe, CORS, Helmet, Rate Limiting)       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       AppModule                                  │
│  ConfigModule, ThrottlerModule, EventEmitterModule              │
│  + 18 Feature Modules                                           │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│  Controllers  │   │   Services    │   │    Guards     │
│  (HTTP Layer) │◄──│(Business Logic)│──►│ (Auth/Roles)  │
└───────────────┘   └───────────────┘   └───────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    PrismaService                                 │
│              (PostgreSQL via Prisma ORM)                        │
└─────────────────────────────────────────────────────────────────┘
```

**Key Patterns:**
- **Modular Architecture:** Each feature is a self-contained module
- **Event-Driven:** Domain events via NestJS EventEmitter
- **Guard-Based Auth:** JWT authentication with role-based access control
- **DTO Validation:** class-validator for input validation

---

## Directory Structure

```
src/
├── main.ts                    # Application entry point
├── app.module.ts              # Root module with all imports
│
├── common/                    # Shared utilities
│   ├── decorators/            # @Public, @Roles, @CurrentUser
│   ├── filters/               # HttpExceptionFilter
│   ├── guards/                # JwtAuthGuard, RolesGuard, OptionalJwtAuthGuard
│   ├── interceptors/          # LoggingInterceptor, TimeoutInterceptor, CsrfInterceptor
│   ├── strategies/            # JwtStrategy (Passport)
│   ├── exceptions/            # Custom exception classes
│   ├── events/                # Domain event classes
│   ├── pipes/                 # Custom validation pipes
│   └── utils/                 # Pagination helpers
│
├── config/                    # Configuration files
│   ├── app.config.ts          # Port, host, URL settings
│   ├── database.config.ts     # PostgreSQL connection
│   ├── jwt.config.ts          # JWT secret & expiry
│   ├── mailer.config.ts       # SMTP email settings
│   ├── cache.config.ts        # Redis configuration
│   ├── payments.config.ts     # Stripe & PayPal settings
│   ├── providers.config.ts    # Third-party integrations
│   └── security.config.ts     # CORS, Helmet, rate limiting
│
├── auth/                      # Authentication module
├── users/                     # User management
├── products/                  # Product catalog & search
├── categories/                # Product categories (hierarchical)
├── attributes/                # Product attributes (color, size, etc.)
├── attribute-values/          # Attribute value options
├── cart/                      # Shopping cart
├── orders/                    # Order processing
├── payments/                  # Payment integrations
├── wishlist/                  # Product favorites
├── reviews/                   # Product reviews & ratings
├── promotions/                # Discount codes
├── addresses/                 # User addresses
├── support-tickets/           # Customer support
├── notifications/             # Email notifications
├── audit/                     # Audit logging
├── search-history/            # Search tracking
└── dropshipping/              # Supplier integration

prisma/
├── schema.prisma              # Database schema (20+ models)
└── migrations/                # Database migrations

test/
├── jest-e2e.json              # E2E test configuration
└── app.controller.spec.ts     # Example test
```

---

## Key Technologies

| Technology | Purpose | Version |
|------------|---------|---------|
| NestJS | Backend framework | 11.0.12 |
| TypeScript | Language | 5.1.3 |
| Prisma | ORM & migrations | 6.5.0 |
| PostgreSQL | Database | 15 |
| Redis | Caching | via ioredis |
| Passport + JWT | Authentication | 11.0.5 |
| class-validator | DTO validation | 0.14.1 |
| Helmet | Security headers | 8.0.0 |
| bcrypt | Password hashing | 5.1.1 |
| Nodemailer | Email sending | 6.10.0 |
| BullMQ | Job queues | 5.41.8 |

---

## Development Workflow

### NPM Scripts

```bash
# Development
npm run start:dev          # Watch mode (recommended)
npm run start:debug        # Debug mode with inspector

# Building
npm run build              # Compile to /dist

# Testing
npm run test               # Unit tests
npm run test:watch         # Watch mode
npm run test:cov           # Coverage report
npm run test:e2e           # E2E tests

# Code Quality
npm run lint               # ESLint with --fix
npm run format             # Prettier formatting

# Database
npx prisma migrate dev     # Create/apply migrations
npx prisma generate        # Generate Prisma client
npx prisma studio          # Database GUI
```

### Docker

```bash
docker-compose up -d       # Start PostgreSQL (port 5433)
docker-compose down        # Stop containers
```

---

## Code Conventions

### File Naming
- Files: `kebab-case.ts` (e.g., `products.service.ts`)
- Classes: `PascalCase` (e.g., `ProductsService`)
- Methods: `camelCase` (e.g., `findAll`)
- Constants: `UPPER_SNAKE_CASE`

### Module Structure (per feature)
```
feature/
├── feature.module.ts        # Module definition
├── feature.controller.ts    # HTTP endpoints
├── feature.service.ts       # Business logic
├── dto/
│   ├── create-feature.dto.ts
│   ├── update-feature.dto.ts
│   └── filter-feature.dto.ts
├── entities/                # (if needed, often Prisma types suffice)
└── listeners/               # Event listeners (if applicable)
```

### DTO Pattern
```typescript
// Always use class-validator decorators
import { IsString, IsOptional, IsUUID, IsNumber, Min } from 'class-validator';

export class CreateProductDto {
  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsUUID('4', { each: true })
  @IsOptional()
  categories?: string[];
}
```

### Service Pattern
```typescript
@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {}

  async create(dto: CreateProductDto): Promise<Product> {
    this.logger.debug(`Creating product: ${JSON.stringify(dto)}`);
    // Business logic here
    return this.prisma.product.create({ data: dto });
  }
}
```

### Controller Pattern
```typescript
@Controller('products')
export class ProductsController {
  private readonly logger = new Logger(ProductsController.name);

  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  create(@Body() createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
  }

  @Get()
  @Public()  // Skip authentication
  findAll(@Query() filterDto: FilterProductDto) {
    return this.productsService.findAll(filterDto);
  }

  @Get(':id')
  @Public()
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findOne(id);
  }
}
```

### TypeScript Configuration
The project uses relaxed TypeScript settings:
- `strictNullChecks: false`
- `noImplicitAny: false`
- Target: ES2021

---

## Database (Prisma)

### Key Models

| Model | Purpose |
|-------|---------|
| `User` | Users with roles, 2FA, verification |
| `Product` | Products with SKU, pricing, stock |
| `Category` | Hierarchical categories |
| `Order` | Orders with status tracking |
| `OrderItem` | Line items in orders |
| `Payment` | Payment records |
| `Cart` / `CartItem` | Shopping cart |
| `Wishlist` / `WishlistItem` | Product favorites |
| `Review` | Product reviews |
| `Promotion` | Discount codes |
| `Address` | Shipping/billing addresses |
| `Supplier` | Dropshipping suppliers |
| `SupportTicket` | Customer support |
| `AuditLog` | Audit trail |

### Enums
```prisma
enum Role { USER, ADMIN, SUPPLIER }
enum OrderStatus { PENDING, PAYMENT_PENDING, PROCESSING, SHIPPED, DELIVERED, CANCELED, REFUNDED, ON_HOLD, PARTIALLY_SHIPPED, COMPLETED }
enum PaymentStatus { PENDING, PAID, FAILED, REFUNDED, PARTIALLY_REFUNDED }
enum TicketStatus { OPEN, IN_PROGRESS, RESOLVED, CLOSED, WAITING_FOR_CUSTOMER, WAITING_FOR_AGENT }
enum DiscountType { PERCENTAGE, FIXED_AMOUNT, FREE_SHIPPING }
enum AddressType { SHIPPING, BILLING }
```

### Common Prisma Operations
```typescript
// Find with relations
const product = await this.prisma.product.findUnique({
  where: { id },
  include: { categories: true, reviews: true }
});

// Pagination with count
const [data, total] = await this.prisma.$transaction([
  this.prisma.product.findMany({ skip, take, where }),
  this.prisma.product.count({ where })
]);

// Soft delete (uses isActive flag)
await this.prisma.product.update({
  where: { id },
  data: { isActive: false }
});
```

### Migration Commands
```bash
npx prisma migrate dev --name description  # Create migration
npx prisma migrate deploy                   # Apply in production
npx prisma db push                          # Push schema changes (dev only)
```

---

## Authentication & Authorization

### Guards

| Guard | Purpose |
|-------|---------|
| `JwtAuthGuard` | Validates JWT Bearer token |
| `RolesGuard` | Checks user roles |
| `OptionalJwtAuthGuard` | Auth if token present, skip if not |

### Decorators

| Decorator | Usage |
|-----------|-------|
| `@Public()` | Skip authentication |
| `@Roles(Role.ADMIN)` | Require specific roles |
| `@CurrentUser()` | Inject current user object |

### Usage Examples
```typescript
// Public endpoint
@Get()
@Public()
findAll() { }

// Protected endpoint (any authenticated user)
@Post()
@UseGuards(JwtAuthGuard)
create() { }

// Admin only
@Delete(':id')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
remove() { }

// Optional auth (user available if logged in)
@Get()
@UseGuards(OptionalJwtAuthGuard)
findAll(@CurrentUser() user?: User) { }
```

### User Roles
- `USER` - Standard user access
- `ADMIN` - Full system access
- `SUPPLIER` - Supplier-specific access

---

## Configuration

### Required Environment Variables

```bash
# Application
NODE_ENV=development
PORT=3000
APP_URL=http://localhost:3000
GLOBAL_PREFIX=api

# Database
DATABASE_URL=postgresql://user:password@localhost:5433/ecommerce
SHADOW_DATABASE_URL=postgresql://user:password@localhost:5433/ecommerce_shadow

# JWT
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=1h
JWT_REFRESH_SECRET=your-refresh-secret
JWT_REFRESH_EXPIRES_IN_MS=604800000

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_TTL=3600

# Email (SMTP)
MAILER_HOST=smtp.example.com
MAILER_PORT=465
MAILER_USER=user@example.com
MAILER_PASSWORD=password
MAILER_DEFAULT_FROM_ADDRESS=noreply@example.com

# Payments
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLIC_KEY=pk_test_...
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
PAYPAL_MODE=sandbox

# Security
CORS_ORIGIN=http://localhost:3000
RATE_LIMIT_TTL=60
RATE_LIMIT_MAX=100

# 2FA
TWO_FACTOR_APP_NAME=MiEcommerce
```

---

## API Endpoints Structure

All endpoints are prefixed with `/api` (configurable via `GLOBAL_PREFIX`).

### Products
```
GET    /api/products                 # List/search products (public, optional auth)
GET    /api/products/filters         # Get available filter values (public)
GET    /api/products/:id             # Get product by ID (public)
GET    /api/products/slug/:slug      # Get product by slug (public)
POST   /api/products                 # Create product (admin)
PATCH  /api/products/:id             # Update product (admin)
DELETE /api/products/:id             # Soft delete product (admin)
```

### Auth
```
POST   /api/auth/register            # Register new user
POST   /api/auth/login               # Login
POST   /api/auth/refresh             # Refresh token
POST   /api/auth/logout              # Logout
POST   /api/auth/2fa/enable          # Enable 2FA
POST   /api/auth/2fa/verify          # Verify 2FA code
```

### Users
```
GET    /api/users                    # List users (admin)
GET    /api/users/:id                # Get user (admin/self)
PATCH  /api/users/:id                # Update user
DELETE /api/users/:id                # Deactivate user (admin)
```

### Cart
```
GET    /api/cart                     # Get current cart
POST   /api/cart/items               # Add item to cart
PATCH  /api/cart/items/:id           # Update item quantity
DELETE /api/cart/items/:id           # Remove item
```

### Orders
```
GET    /api/orders                   # List user's orders
GET    /api/orders/:id               # Get order details
POST   /api/orders                   # Create order from cart
PATCH  /api/orders/:id               # Update order status (admin)
```

### Payments
```
POST   /api/payments                 # Create payment intent
POST   /api/payments/webhook         # Payment provider webhooks
GET    /api/payments/:id             # Get payment status
```

---

## Testing

### Unit Tests
```bash
npm run test                         # Run all unit tests
npm run test:watch                   # Watch mode
npm run test:cov                     # With coverage
```

### E2E Tests
```bash
npm run test:e2e                     # Run E2E tests
```

### Test File Pattern
```
src/**/*.spec.ts      # Unit tests
test/**/*.e2e-spec.ts # E2E tests
```

### Example Test Structure
```typescript
import { Test, TestingModule } from '@nestjs/testing';

describe('ProductsService', () => {
  let service: ProductsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ProductsService, PrismaService],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
```

---

## Common Tasks for AI Assistants

### Adding a New Feature Module
1. Create module directory: `src/feature-name/`
2. Create files:
   - `feature-name.module.ts`
   - `feature-name.controller.ts`
   - `feature-name.service.ts`
   - `dto/create-feature-name.dto.ts`
   - `dto/update-feature-name.dto.ts`
3. Add Prisma model to `prisma/schema.prisma` if needed
4. Run `npx prisma migrate dev --name add-feature-name`
5. Import module in `app.module.ts`

### Adding a New API Endpoint
1. Add method to service with business logic
2. Add endpoint to controller with appropriate decorators
3. Create/update DTOs for request validation
4. Add guards/decorators for auth (`@UseGuards`, `@Roles`, `@Public`)

### Modifying Database Schema
1. Edit `prisma/schema.prisma`
2. Run `npx prisma migrate dev --name description`
3. Update related DTOs and services

### Adding Event Handling
```typescript
// Emit event
this.eventEmitter.emit('order.created', new OrderCreatedEvent(order));

// Listen to event
@OnEvent('order.created')
handleOrderCreated(event: OrderCreatedEvent) {
  // Handle event
}
```

### Error Handling
```typescript
// Use custom exceptions
throw new NotFoundExceptionCustom(`Product with ID ${id} not found`);
throw new BadRequestException('Invalid input data');

// All exceptions are caught by HttpExceptionFilter
```

---

## Important Notes

1. **Soft Deletes:** Most entities use `isActive` flag instead of hard deletes
2. **UUIDs:** All primary keys are UUIDs
3. **Timestamps:** All entities have `createdAt` and `updatedAt`
4. **Decimal Precision:** Monetary values use `Decimal(10, 2)`
5. **Rate Limiting:** 100 requests per minute per IP (configurable)
6. **Global Prefix:** All API routes prefixed with `/api`
7. **Validation:** DTOs are automatically validated via global ValidationPipe

---

## Codebase Conventions Summary

- Use `Logger` for debugging/logging in services and controllers
- Always validate input via DTOs with class-validator
- Use Prisma transactions for operations affecting multiple tables
- Emit domain events for cross-module communication
- Prefer soft deletes (`isActive: false`) over hard deletes
- Use guards for authentication/authorization, not middleware
- Keep business logic in services, HTTP concerns in controllers
- Use ParseUUIDPipe for ID parameters in controllers
