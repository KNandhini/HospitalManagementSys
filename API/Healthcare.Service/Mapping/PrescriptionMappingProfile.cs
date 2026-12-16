using AutoMapper;
//using Healthcare.DTOs.Healthcare.DTOs.Prescription;
using Healthcare.DTOs.Prescription;
using Healthcare.Repository.Entities;

namespace Healthcare.Service.Mapping;

public class PrescriptionMappingProfile : Profile
{
    public PrescriptionMappingProfile()
    {
        // entity -> outgoing DTO
        CreateMap<Prescription, PrescriptionDto>();

        // incoming DTOs -> entity (audit columns are set by the stored procedures)
        CreateMap<CreatePrescriptionDto, Prescription>();
        CreateMap<UpdatePrescriptionDto, Prescription>();
    }
}