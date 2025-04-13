// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'; //  Importa ThrottlerModule y ThrottlerGuard
// Importa tus configuraciones:
import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import jwtConfig from './config/jwt.config';
import mailerConfig from './config/mailer.config';
import providersConfig from './config/providers.config';
import securityConfig from './config/security.config';
import cacheConfig from './config/cache.config';
import paymentsConfig from './config/payments.config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { AttributesModule } from './attributes/attributes.module';
import { AttributeValuesModule } from './attribute-values/attribute-values.module';
import { CategoriesModule } from './categories/categories.module';
import { CartModule } from './cart/cart.module';
import { AddressesModule } from './addresses/addresses.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReviewsModule } from './reviews/reviews.module';
import { WishlistModule } from './wishlist/wishlist.module';
import { PromotionsModule } from './promotions/promotions.module';
import { SupportTicketsModule } from './support-tickets/support-tickets.module';
import { AuditModule } from './audit/audit.module';
import { SearchHistoryModule } from './search-history/search-history.module';
import { DropshippingModule } from './dropshipping/dropshipping.module';

@Module({
  imports: [
    
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        databaseConfig,
        jwtConfig,
        mailerConfig,
        providersConfig,
        securityConfig,
        cacheConfig,
        paymentsConfig,
      ],
      envFilePath: ['.env'],
    }),    

    ThrottlerModule.forRoot([  //  Configuración global de ThrottlerModule
      {
        ttl: 60000, //  Tiempo de vida (en milisegundos) - 60 segundos (1 minuto)
        limit: 100, //  Límite de peticiones por minuto (por IP)
      },
    ]),
    EventEmitterModule.forRoot(), // <-- 2. Añade la configuración aquí

    AuthModule,   //  Importa AuthModule
    UsersModule, 
    ProductsModule, AttributesModule,
     AttributeValuesModule, CategoriesModule, 
     CartModule, AddressesModule, OrdersModule,
      PaymentsModule, NotificationsModule, ReviewsModule, WishlistModule, PromotionsModule, SupportTicketsModule, AuditModule, SearchHistoryModule, DropshippingModule,  //  Importa UsersModule  <--  Aquí está bien
    // ... otros módulos ...
  ],
  controllers: [],
  providers: [
    // {  <-- Ya no se usa el APP_GUARD para ThrottlerGuard
    //   provide: APP_GUARD,
    //   useClass: ThrottlerGuard,
    // },
  ], //  Sin proveedores globales (por ahora)
})
export class AppModule {}