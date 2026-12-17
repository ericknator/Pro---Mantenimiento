package pe.com.promantenimineto.dto;

import java.time.LocalDateTime;

import pe.com.promantenimineto.entity.IncidenciaEntity;
import pe.com.promantenimineto.entity.UsuarioPerfilEntity;

public record IncidenciaGestionDto(
        Long id, String codigo, String ubicacion, String descripcion, LocalDateTime fechaReporte,
        Catalogo categoria, Catalogo prioridad, Estado estado, Persona solicitante,
        Responsable responsableActual, Activo activo) {

    public record Catalogo(Long id, String nombre) {}
    public record Estado(String codigo, String nombre) {}
    public record Persona(String nombres, String apellidos) {}
    public record Responsable(Long id, String nombres, String apellidos) {}
    public record Activo(Long id, String codigo, String nombre) {}

    public static IncidenciaGestionDto desde(IncidenciaEntity i) {
        var categoria = i.getCategoria();
        var prioridad = i.getPrioridad();
        var estado = i.getEstado();
        var activo = i.getActivo();
        var responsable = i.getResponsableActual();
        return new IncidenciaGestionDto(i.getId(), i.getCodigo(), i.getUbicacion(), i.getDescripcion(),
                i.getFechaReporte(),
                categoria == null ? null : new Catalogo(categoria.getId(), categoria.getNombre()),
                prioridad == null ? null : new Catalogo(prioridad.getId(), prioridad.getNombre()),
                estado == null ? null : new Estado(estado.getCodigo(), estado.getNombre()),
                persona(i.getSolicitante()),
                responsable == null ? null : new Responsable(responsable.getId(), responsable.getNombres(), responsable.getApellidos()),
                activo == null ? null : new Activo(activo.getId(), activo.getCodigo(), activo.getNombre()));
    }

    private static Persona persona(UsuarioPerfilEntity usuario) {
        return usuario == null ? null : new Persona(usuario.getNombres(), usuario.getApellidos());
    }
}
