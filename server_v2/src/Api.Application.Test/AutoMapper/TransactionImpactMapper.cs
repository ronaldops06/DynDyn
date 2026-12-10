using Api.Domain.Dtos.Category;
using Api.Domain.Dtos.Transaction;
using Api.Domain.Enums;
using Api.Domain.Models;
using Domain.Helpers;
using Xunit;

namespace Api.Application.Test.AutoMapper
{
    public class TransactionImpactMapper : BaseTestApplication
    {
        [Fact(DisplayName = "É possível mapear os modelos")]
        public void Eh_Possivel_Mapear_Os_Modelos()
        {
            //Referências
            
            var transactionImpactRequestDto = new TransactionImpactRequestDto()
            {
                Id = 1,
                AppliedToValue = true,
                IsOrigin = true
            };

            //Dto -> Model
            var model = Mapper.Map<TransactionImpactModel>(transactionImpactRequestDto);
            Assert.Equal(model.Id, transactionImpactRequestDto.Id);
            Assert.True(model.AppliedToValue);
            Assert.True(model.IsOrigin);
            //

            //Model -> DtoResult
            var transactionImpactResponseDto = Mapper.Map<TransactionImpactResponseDto>(model);
            Assert.Equal(transactionImpactResponseDto.Id, model.Id);
            Assert.True(transactionImpactResponseDto.AppliedToValue);
            Assert.True(transactionImpactResponseDto.IsOrigin);
            //
        }

        [Fact(DisplayName = "É possível mapear os modelos em lista")]
        public void Eh_Possivel_Mapear_Os_Modelos_Em_Lista()
        {
            //Referências

            var listModel = new List<TransactionImpactModel>();

            for (int i = 1; i <= 5; i++)
            {
                var transactionImpactModel = new TransactionImpactModel
                {
                    Id = i,
                    //
                    DataCriacao = DateTime.UtcNow,
                    DataAlteracao = DateTime.UtcNow

                };
                listModel.Add(transactionImpactModel);
            }

            //List<Model> -> List<Dto>
            var listDto = Mapper.Map<List<TransactionImpactResponseDto>>(listModel);

            Assert.True(listDto.Count() == listModel.Count());

            for (int i = 0; i < listDto.Count(); i++)
            {
                Assert.Equal(listDto[i].Id, listModel[i].Id);
               //
            }

            var pageList = new PageList<TransactionImpactModel>(listModel, listModel.Count, 1, listModel.Count);

            //PageList -> DtoResult
            var listResponseDto = Mapper.Map<List<TransactionImpactResponseDto>>(pageList);

            Assert.True(listResponseDto.Count() == listModel.Count());

            for (int i = 0; i < listDto.Count(); i++)
            {
                Assert.Equal(listResponseDto[i].Id, listModel[i].Id);
                //
            }
        }
    }
}