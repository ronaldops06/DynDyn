using System.Collections.Generic;
using System.Globalization;
using Api.Data.Repository;
using Api.Data.Test.Helpers;
using Api.Domain.Entities;
using Api.Domain.Enums;
using Data.Context;
using Data.Repository;
using Domain.Entities;
using Domain.Helpers;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using static Api.Data.Test.Helpers.BaseHelper;

namespace Api.Data.Test.Portfolio
{
    public class PortfolioExecuteGetAll : BaseTestGet<PortfolioEntity>, IClassFixture<DbTest>
    {
        public PortfolioExecuteGetAll(DbTest dbTest) : base(dbTest) { }

        [Fact(DisplayName = "Get de Portfólio inclui atributos")]
        public async Task Get_Por_Portfolio_Retorna_Seus_Atributos()
        {
            using (var context = serviceProvider.GetService<SomniaContext>())
            {
                var user = await new UserRepository(context).InsertAsync(UserHelper.GetLoggedUserFake());
                var category = await new CategoryRepository(context).InsertAsync(new CategoryEntity
                {
                    Name = "Categoria de teste",
                    Type = CategoryType.Conta,
                    Status = StatusType.Ativo,
                    UserId = user.Id
                });
                var attribute = await new AttributeRepository(context).InsertAsync(new AttributeEntity
                {
                    Name = "Atributo de teste",
                    DataType = AttributeDataType.Number,
                    Status = StatusType.Ativo,
                    UserId = user.Id,
                    Options = new List<AttributeOptionEntity>()
                });
                var portfolioRepository = new PortfolioRepository(context);

                await portfolioRepository.InsertAsync(new PortfolioEntity
                {
                    Name = "Portfólio de teste",
                    Type = PortfolioType.Ativo,
                    Group = PortfolioGroupType.Bens,
                    Status = StatusType.Ativo,
                    CategoryId = category.Id,
                    UserId = user.Id,
                    Attributes = new List<PortfolioAttributeEntity>
                    {
                        new()
                        {
                            AttributeId = attribute.Id,
                            ActionType = AttributeActionType.Informed,
                            Status = StatusType.Ativo,
                            UserId = user.Id,
                            ValueNumber = 10
                        }
                    }
                });

                var page = await portfolioRepository.SelectByParamAsync(user.Id, new PageParams
                {
                    PageNumber = 1,
                    PageSize = 10
                });
                var portfolio = Assert.Single(page.Itens);
                var portfolioAttribute = Assert.Single(portfolio.Attributes);

                Assert.NotNull(portfolioAttribute.Attribute);
                Assert.Equal(attribute.Id, portfolioAttribute.Attribute.Id);
            }
        }

        [Fact(DisplayName = "Get de Conta")]
        [Trait("GET", "PortfolioEntity")]
        public async Task Eh_Possivel_Realizar_Get_Conta()
        {
            using (var context = serviceProvider.GetService<SomniaContext>())
            {
                UserRepository userRepository = new UserRepository(context);
                var userCreated = await userRepository.InsertAsync(UserHelper.GetLoggedUserFake());
                Assert.NotNull(userCreated);
                Assert.True(userCreated.Id > 0);
                
                CategoryRepository _repositorioCategory = new CategoryRepository(context);
                CategoryEntity _categoryEntity = new CategoryEntity()
                {
                    Name = "Corrente",
                    Type = CategoryType.Conta,
                    Status = StatusType.Ativo,
                    UserId = userCreated.Id,
                    User = userCreated
                };

                var _categoryCreated = await _repositorioCategory.InsertAsync(_categoryEntity);
                Assert.NotNull(_categoryCreated);
                Assert.True(_categoryCreated.Id > 0);
                Assert.Equal(_categoryEntity.Name, _categoryCreated.Name);
                Assert.Equal(_categoryEntity.Type, _categoryCreated.Type);
                Assert.Equal(_categoryEntity.Status, _categoryCreated.Status);
                Assert.Equal(_categoryEntity.User.Id, _categoryCreated.User.Id);

                PortfolioRepository _repositorio = new PortfolioRepository(context);

                PortfolioEntity parentPortfolioEntity = new PortfolioEntity()
                {
                    Name = "Geral",
                    Status = StatusType.Ativo,
                    CategoryId = _categoryCreated.Id,
                    Category = _categoryCreated,
                    UserId = userCreated.Id,
                    User = userCreated
                };

                var _parentPortfolioCreated = await _repositorio.InsertAsync(parentPortfolioEntity);
                Assert.NotNull(_parentPortfolioCreated);
                Assert.Equal(parentPortfolioEntity.Name, _parentPortfolioCreated.Name);
                Assert.Equal(parentPortfolioEntity.Status, _parentPortfolioCreated.Status);
                Assert.Equal(parentPortfolioEntity.CategoryId, _parentPortfolioCreated.CategoryId);
                Assert.Equal(parentPortfolioEntity.Category.Id, _parentPortfolioCreated.Category.Id);
                Assert.Equal(parentPortfolioEntity.ParentPortfolioId, _parentPortfolioCreated.ParentPortfolioId);
                Assert.Equal(parentPortfolioEntity.ParentPortfolio?.Id, _parentPortfolioCreated.ParentPortfolio?.Id);
                Assert.Equal(parentPortfolioEntity.UserId, _parentPortfolioCreated.UserId);
                Assert.Equal(parentPortfolioEntity.User.Id, _parentPortfolioCreated.User.Id);
                Assert.True(_parentPortfolioCreated.Id > 0);

                PortfolioRepository portfolioRepository = new PortfolioRepository(context);

                for (int i = 1; i < RECORD_NUMBER; i++)
                {
                    PortfolioEntity _entity = new PortfolioEntity
                    {
                        Name = Faker.Name.FullName(),
                        Description = Faker.Lorem.Paragraph(3),
                        CurrencyCode = "BRL",
                        AcquisitionCost = 1500.50,
                        Status = GetStatusTypeRandom(),
                        CategoryId = _categoryCreated.Id,
                        Category = _categoryCreated,
                        ParentPortfolioId = parentPortfolioEntity.Id,
                        ParentPortfolio = parentPortfolioEntity,
                        UserId = userCreated.Id,
                        User = userCreated
                    };

                    await portfolioRepository.InsertAsync(_entity);
                }

                await RealizaGetPaginado(userCreated.Id, portfolioRepository);

                Thread.Sleep(1000);
                var lastSyncDate = DateTime.ParseExact(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"), "yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
                Thread.Sleep(1000);

                for (int i = 1; i <= RECORD_NUMBER; i++)
                {
                    PortfolioEntity _entity = new PortfolioEntity
                    {
                        Name = Faker.Name.FullName(),
                        Status = GetStatusTypeRandom(),
                        CategoryId = _categoryCreated.Id,
                        Category = _categoryCreated,
                        ParentPortfolioId = parentPortfolioEntity.Id,
                        ParentPortfolio = parentPortfolioEntity,
                        UserId = userCreated.Id,
                        User = userCreated
                    };

                    await portfolioRepository.InsertAsync(_entity);
                }

                await RealizaGetLasSyncDate(userCreated.Id, portfolioRepository, lastSyncDate, 36);

                Thread.Sleep(1000);
                lastSyncDate = DateTime.ParseExact(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"), "yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
                Thread.Sleep(1000);

                //O teste abaixo irá atualizar um número objetos para verificar se retorna corretamente
                for (int i = 10; i < (RECORD_NUMBER + 10); i++)
                {
                    PortfolioEntity _entity = await portfolioRepository.SelectByIdAsync(userCreated.Id, i);

                    await portfolioRepository.UpdateAsync(_entity);
                }

                await RealizaGetLasSyncDate(userCreated.Id, portfolioRepository, lastSyncDate, 10);
            }
        }
    }
}