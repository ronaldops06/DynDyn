using Api.Domain.Dtos.Attribute;
using Api.Domain.Dtos.Balance;
using Api.Domain.Dtos.Category;
using Api.Domain.Dtos.Device;
using Api.Domain.Dtos.Maintenance;
using Api.Domain.Dtos.Operation;
using Api.Domain.Dtos.Portfolio;
using Api.Domain.Dtos.TotalizerRole;
using Api.Domain.Dtos.Transaction;
using Api.Domain.Enums;
using Api.Domain.Models;
using AutoMapper;
using Domain.Dtos.User;
using Domain.Helpers;
using Domain.Models;

namespace CrossCutting.Mappings
{
    public class DtoToModelProfile : Profile
    {
        private int? _intNullable = null;

        public DtoToModelProfile()
        {
            CreateMap<LoginDto, TransientUserModel>();
            CreateMap<UserRequestDto, TransientUserModel>();
            CreateMap<TransientUserModel, LoginResponseDto>();
            CreateMap<UserDto, UserModel>().ReverseMap();
            CreateMap<UserRequestDto, UserModel>();
            CreateMap<UserModel, UserResponseDto>();
            CreateMap<TransientUserModel, ValidationUserResponseDto>();

            CreateMap<AttributeRequestDto, AttributeModel>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToEnum<StatusType>()))
                .ForMember(dest => dest.DataType, opt => opt.MapFrom(src => src.DataType.ToEnum<AttributeDataType>()));
            CreateMap<AttributeModel, AttributeResponseDto>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => (int)src.Status))
                .ForMember(dest => dest.DataType, opt => opt.MapFrom(src => (int)src.DataType));

            CreateMap<AttributeOptionRequestDto, AttributeOptionModel>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToEnum<StatusType>()));
            CreateMap<AttributeOptionModel, AttributeOptionResponseDto>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => (int)src.Status));
            
            CreateMap<CategoryRequestDto, CategoryModel>()
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToEnum<StatusType>()))
            .ForMember(dest => dest.Type, opt => opt.MapFrom(src => src.Type.ToEnum<CategoryType>()));
            CreateMap<CategoryModel, CategoryResponseDto>()
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => (int)src.Status))
            .ForMember(dest => dest.Type, opt => opt.MapFrom(src => (int)src.Type));

            CreateMap<PortfolioRequestDto, PortfolioModel>()
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToEnum<StatusType>()))
            .ForMember(dest => dest.ParentPortfolioId, opt => opt.MapFrom(src => src.ParentPortfolio.Id))
            .ForMember(dest => dest.CategoryId, opt => opt.MapFrom(src => src.Category.Id));

            CreateMap<PortfolioModel, PortfolioResponseDto>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => (int)src.Status));
            
            CreateMap<PortfolioAttributeRequestDto, PortfolioAttributeModel>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToEnum<StatusType>()))
                .ForMember(dest => dest.ActionType, opt => opt.MapFrom(src => src.ActionType.ToEnum<AttributeActionType>()))
                .ForMember(dest => dest.AttributeId, opt => opt.MapFrom(src => src.Attribute.Id))
                .ForMember(dest => dest.AttributeOptionId, opt => opt.MapFrom(src => src.AttributeOption.Id))
                .ForMember(dest => dest.ValueBoolean, opt => opt.MapFrom(src => src.ValueBoolean == SituationType.Sim));
            CreateMap<PortfolioAttributeModel, PortfolioAttributeResponseDto>()
                .ForMember(dest => dest.Status, opt => opt.MapFrom(src => (int)src.Status))
                .ForMember(dest => dest.ActionType, opt => opt.MapFrom(src => (int)src.ActionType))
                .ForMember(dest => dest.ValueBoolean, opt => opt.MapFrom(src => src.ValueBoolean ?? false ? SituationType.Sim : SituationType.Nao));;
            
            CreateMap<OperationRequestDto, OperationModel>()
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => src.Status.ToEnum<StatusType>()))
            .ForMember(dest => dest.Type, opt => opt.MapFrom(src => src.Type.ToEnum<OperationType>()))
            .ForMember(dest => dest.CategoryId, opt => opt.MapFrom(src => src.Category.Id));
            CreateMap<OperationModel, OperationResponseDto>()
            .ForMember(dest => dest.Status, opt => opt.MapFrom(src => (int)src.Status))
            .ForMember(dest => dest.Type, opt => opt.MapFrom(src => (int)src.Type));
            
            CreateMap<OperationRoleRequestDto, OperationRoleModel>();
            CreateMap<OperationRoleModel, OperationRoleResponseDto>();
            
            CreateMap<TransactionRequestDto, TransactionModel>()
            .ForMember(dest => dest.ParentTransactionId, opt => opt.MapFrom(src => (src.ParentTransaction != null) ? src.ParentTransaction.Id : _intNullable))
            .ForMember(dest => dest.PortfolioId, opt => opt.MapFrom(src => src.Portfolio.Id))
            .ForMember(dest => dest.DestinationPortfolioId, opt => opt.MapFrom(src => (src.DestinationPortfolio != null) ? src.DestinationPortfolio.Id : _intNullable))
            .ForMember(dest => dest.OperationId, opt => opt.MapFrom(src => src.Operation.Id))
            .ForMember(dest => dest.Consolidated, opt => opt.MapFrom(src => src.Consolidated ? 1 : 0));
            CreateMap<TransactionModel, TransactionResponseDto>()
            .ForMember(dest => dest.Consolidated, opt => opt.MapFrom(src => (src.Consolidated == SituationType.Sim) ? true : false));
            CreateMap<TransactionImpactRequestDto, TransactionImpactModel>()
                .ForMember(dest => dest.PortfolioId, opt => opt.MapFrom(src => src.Portfolio.Id))
                .ForMember(dest => dest.PortfolioAttributeId, opt => opt.MapFrom(src =>
                    src.PortfolioAttribute == null ? (int?)null : src.PortfolioAttribute.Id))
                .ForMember(dest => dest.ImpactType, opt => opt.MapFrom(src => src.ImpactType.ToEnum<TransactionImpactType>()))
                .ForMember(dest => dest.OperationType, opt => opt.MapFrom(src => src.OperationType.ToEnum<TransactionImpactOperationType>()));
            CreateMap<TransactionImpactModel, TransactionImpactResponseDto>()
                .ForMember(dest => dest.ImpactType, opt => opt.MapFrom(src => (int)src.ImpactType))
                .ForMember(dest => dest.OperationType, opt => opt.MapFrom(src => (int)src.OperationType));
            CreateMap<TransactionTotalModel, TransactionTotalResponseDto>();
            
            CreateMap<BalanceRequestDto, BalanceModel>()
                .ForMember(dest => dest.PortfolioId, opt => opt.MapFrom(src => src.Portfolio.Id));
            CreateMap<BalanceModel, BalanceResponseDto>();

            CreateMap<DeviceRequestDto, DeviceModel>();
            CreateMap<DeviceModel, DeviceResponseDto>();

            CreateMap<TrashModel, TrashResponseDto>();
            
            CreateMap<TotalizerRoleRequestDto, TotalizerRoleModel>()
                .ForMember(dest => dest.Type, opt => opt.MapFrom(src => src.Type.ToEnum<TotalizerType>()));
            CreateMap<TotalizerRoleModel, TotalizerRoleResponseDto>()
                .ForMember(dest => dest.Type, opt => opt.MapFrom(src => (int)src.Type));;
        }
    }
}
