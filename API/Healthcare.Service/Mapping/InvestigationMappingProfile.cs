using AutoMapper;
using Healthcare.DTOs.Investigation;
using Healthcare.Repository.Entities;

namespace Healthcare.Service.Mapping;

public class InvestigationMappingProfile : Profile
{
    public InvestigationMappingProfile()
    {
        // entity -> outgoing DTO
        CreateMap<Investigation, InvestigationDto>();

        // incoming update DTO -> entity (audit columns are set by the stored procedure)
        CreateMap<UpdateInvestigationDto, Investigation>();
    }
}