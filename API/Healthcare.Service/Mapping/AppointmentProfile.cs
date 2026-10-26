using AutoMapper;
using Healthcare.DTOs.Appointment;
using Healthcare.Repository.Entities;

namespace Healthcare.Service.Mappings;

public class AppointmentProfile : Profile
{
    public AppointmentProfile()
    {
        // Create: request -> entity. Id comes from the database, so it is ignored.
        CreateMap<CreateAppointmentDto, Appointment>()
            .ForMember(d => d.AppointmentId, o => o.Ignore())
            .ForMember(d => d.AppointmentTime, o => o.MapFrom(s => s.AppointmentDate.TimeOfDay))
            .ForMember(d => d.Status, o => o.MapFrom(_ => "Scheduled"))   // change to your default status
            .ForMember(d => d.PatientName, o => o.Ignore())
            .ForMember(d => d.MRN, o => o.Ignore())
            .ForMember(d => d.DoctorName, o => o.Ignore());

        // Read: entity -> response / search DTOs
        CreateMap<Appointment, AppointmentResponseDto>();
        CreateMap<Appointment, AppointmentSearchResultDto>()
            .ForMember(d => d.PatientName, o => o.MapFrom(s => s.PatientName ?? string.Empty))
            .ForMember(d => d.DoctorName, o => o.MapFrom(s => s.DoctorName ?? string.Empty));
    }
}