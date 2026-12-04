using Api.Data.Mapping;
using Api.Domain.Entities;
using Data.Mapping;
using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using System;
using Api.Domain.Enums;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Data.Context
{
    public class SomniaContext : DbContext
    {
        public DbSet<TransientUserEntity> TransientUsers { get; set; }
        public DbSet<UserEntity> Users { get; set; }
        public DbSet<CategoryEntity> Category { get; set; }
        public DbSet<PortfolioEntity> Portfolio { get; set; }
        public DbSet<OperationEntity> Operation { get; set; }
        public DbSet<OperationRoleEntity> OperationRole { get; set; }
        public DbSet<TransactionEntity> Transaction { get; set; }
        public DbSet<OperationRoleLinkEntity> TransactionRoleLink { get; set; }
        public DbSet<BalanceEntity> Balance { get; set; }
        public DbSet<DeviceEntity> Device { get; set; }
        public DbSet<NotificationEntity> Notification { get; set; }
        public DbSet<TrashEntity> Trash { get; set; }
        public DbSet<TotalizerRoleEntity> TotalizerRole { get; set; }
        public DbSet<TotalizerRoleLinkEntity> TotalizerRoleLink { get; set; }
        public DbSet<AttributeEntity> Attribute { get; set; }
        public DbSet<AttributeOptionEntity> AttributeOption { get; set; }
        public DbSet<PortfolioAttributeEntity> PortfolioAttribute { get; set; }
        public DbSet<TransactionImpactEntity> TransactionImpact { get; set; }

        public SomniaContext(DbContextOptions<SomniaContext> options) : base(options) { }

        protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
        {
            configurationBuilder.Properties<DateTime>()
                .HaveConversion<UtcDateTimeConverter>();
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            modelBuilder.Entity<TransientUserEntity>(new TransientUserMap().Configure);
            modelBuilder.Entity<UserEntity>(new UserMap().Configure);
            modelBuilder.Entity<CategoryEntity>(new CategoryMap().Configure);
            modelBuilder.Entity<OperationEntity>(new OperationMap().Configure);
            modelBuilder.Entity<TransactionEntity>(new TransactionMap().Configure);
            modelBuilder.Entity<OperationRoleEntity>(new OperationRoleMap().Configure);
            modelBuilder.Entity<OperationRoleLinkEntity>(new OperationRoleLinkMap().Configure);
            modelBuilder.Entity<BalanceEntity>(new BalanceMap().Configure);
            modelBuilder.Entity<PortfolioEntity>(new PortfolioMap().Configure);
            modelBuilder.Entity<DeviceEntity>(new DeviceMap().Configure);
            modelBuilder.Entity<NotificationEntity>(new NotificationMap().Configure);
            modelBuilder.Entity<TrashEntity>(new TrashMap().Configure);
            modelBuilder.Entity<TotalizerRoleEntity>(new TotalizerRoleMap().Configure);
            modelBuilder.Entity<TotalizerRoleLinkEntity>(new TotalizerRoleLinkMap().Configure);
            modelBuilder.Entity<AttributeEntity>(new AttributeMap().Configure);
            modelBuilder.Entity<AttributeOptionEntity>(new AttributeOptionMap().Configure);
            modelBuilder.Entity<PortfolioAttributeEntity>(new PortfolioAttributeMap().Configure);
            modelBuilder.Entity<TransactionImpactEntity>(new TransactionImpactMap().Configure);
            
            modelBuilder.Entity<UserEntity>().HasData(
                new UserEntity
                {
                    Id = 1,
                    Name = "Administrador",
                    Login = "admin@gmail.com",
                    Password = "pgadmin",
                    DataCriacao = new DateTime(2026, 11, 29, 19, 29, 15, 49, DateTimeKind.Utc).AddTicks(3599),
                    Role = String.Empty
                },
                new UserEntity
                {
                    Id = 2,
                    Name = "Operação",
                    Login = "ope@gmail.com",
                    Password = "pgadmin",
                    DataCriacao = new DateTime(2026, 11, 29, 19, 29, 15, 190, DateTimeKind.Utc).AddTicks(6520),
                    Role = String.Empty
                }
            );

            /*modelBuilder.Entity<CategoryEntity>().HasData(
                new CategoryEntity
                {
                    Id = 1,
                    Name = "Transferência",
                    Type = CategoryType.Operação,
                    Status = StatusType.Ativo,
                });*/
        }

        private sealed class UtcDateTimeConverter : ValueConverter<DateTime, DateTime>
        {
                public UtcDateTimeConverter() : base(
                    value => value.Kind == DateTimeKind.Local
                        ? value.ToUniversalTime()
                        : DateTime.SpecifyKind(value, DateTimeKind.Utc),
                    value => DateTime.SpecifyKind(value, DateTimeKind.Utc))
                {
                }
        }
    }
}
