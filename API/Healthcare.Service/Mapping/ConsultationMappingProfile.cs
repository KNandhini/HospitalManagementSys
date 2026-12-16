using AutoMapper;
using Healthcare.DTOs.Consultation;
using Healthcare.Repository.Entities;

namespace Healthcare.Service.Mapping;

public class ConsultationMappingProfile : Profile
{
    public ConsultationMappingProfile()
    {
        // entity -> outgoing DTO
        CreateMap<Consultation, ConsultationDto>();

        // incoming DTOs -> entity (audit columns are set by the stored procedures)
        CreateMap<CreateConsultationDto, Consultation>();
        CreateMap<UpdateConsultationDto, Consultation>();
    }
}