package pe.com.promantenimineto.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import pe.com.promantenimineto.entity.*;
import pe.com.promantenimineto.repository.*;
import pe.com.promantenimineto.service.impl.IncidenciaServiceImpl;

@ExtendWith(MockitoExtension.class)
class IncidenciaGestionTest {
    @Mock IncidenciaRepository repositorio;
    @Mock UsuarioPerfilRepository usuarioPerfilRepositorio;
    @Mock CategoriaIncidenciaRepository categoriaRepositorio;
    @Mock PrioridadIncidenciaRepository prioridadRepositorio;
    @Mock EstadoIncidenciaRepository estadoRepositorio;
    @Mock TipoAccionIncidenciaRepository tipoAccionRepositorio;
    @Mock ActuacionIncidenciaRepository actuacionRepositorio;
    @Mock AsignacionIncidenciaRepository asignacionRepositorio;
    @InjectMocks IncidenciaServiceImpl servicio;

    @AfterEach void cerrarSesion() {
        SecurityContextHolder.clearContext();
    }

    private UsuarioPerfilEntity perfil(Long id, String rol) {
        return UsuarioPerfilEntity.builder().id(id).nombres("Usuario " + id).activo(true)
                .rol(RolEntity.builder().codigo(rol).activo(true).build()).build();
    }

    private UsuarioPerfilEntity autenticar(String rol) {
        var actor = perfil(10L, rol);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(actor, null, List.of()));
        return actor;
    }

    private IncidenciaEntity solicitud() {
        return IncidenciaEntity.builder()
                .categoria(CategoriaIncidenciaEntity.builder().id(1L).build())
                .prioridad(PrioridadIncidenciaEntity.builder().id(2L).build())
                .responsableActual(perfil(20L, "MANTENIMIENTO")).build();
    }

    @Test void porteriaConsultaLaBandejaYConservaLaConsultaPersonalPorSeparado() {
        var actor = autenticar("PORTERIA_SEGURIDAD");
        var reportadaPorResidente = IncidenciaEntity.builder().id(7L)
                .solicitante(perfil(30L, "RESIDENTE")).build();
        when(repositorio.findAllByOrderByFechaReporteDesc()).thenReturn(List.of(reportadaPorResidente));
        assertEquals("Usuario 30", servicio.listarGestion().getFirst().solicitante().nombres());
        assertTrue(servicio.findAll().isEmpty());
        verify(repositorio).findBySolicitanteId(actor.getId());
    }

    @ParameterizedTest
    @ValueSource(strings = {"RESIDENTE", "MANTENIMIENTO"})
    void otrosRolesNoPuedenLeerNiAsignarDesdeGestion(String rol) {
        autenticar(rol);
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ResponseStatusException.class, servicio::listarGestion).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ResponseStatusException.class,
                        () -> servicio.clasificarDesdeGestion(solicitud(), 7L)).getStatusCode());
        verifyNoInteractions(repositorio, asignacionRepositorio);
    }

    @Test void porteriaAsignaUnReporteYQuedaComoAutorEnElHistorial() {
        var portero = autenticar("PORTERIA_SEGURIDAD");
        var categoria = CategoriaIncidenciaEntity.builder().id(1L).nombre("Gasfitería").build();
        var prioridad = PrioridadIncidenciaEntity.builder().id(2L).nombre("Alta").build();
        var tecnico = perfil(20L, "MANTENIMIENTO");
        var incidencia = IncidenciaEntity.builder().id(7L)
                .estado(EstadoIncidenciaEntity.builder().codigo("REPORTADA").build()).build();
        when(repositorio.findParaAsignacion(7L)).thenReturn(Optional.of(incidencia));
        when(usuarioPerfilRepositorio.findById(20L)).thenReturn(Optional.of(tecnico));
        when(categoriaRepositorio.findById(1L)).thenReturn(Optional.of(categoria));
        when(prioridadRepositorio.findById(2L)).thenReturn(Optional.of(prioridad));
        when(estadoRepositorio.findByCodigo("ASIGNADA"))
                .thenReturn(Optional.of(EstadoIncidenciaEntity.builder().codigo("ASIGNADA").build()));
        when(tipoAccionRepositorio.findByCodigo("CLASIFICACION"))
                .thenReturn(Optional.of(TipoAccionIncidenciaEntity.builder().codigo("CLASIFICACION").build()));
        when(repositorio.save(incidencia)).thenReturn(incidencia);

        var resultado = servicio.clasificarDesdeGestion(solicitud(), 7L);

        assertEquals("ASIGNADA", resultado.estado().codigo());
        assertEquals(tecnico.getId(), resultado.responsableActual().id());
        assertSame(tecnico, incidencia.getResponsableActual());
        var asignacion = ArgumentCaptor.forClass(AsignacionIncidenciaEntity.class);
        verify(asignacionRepositorio).save(asignacion.capture());
        assertSame(portero, asignacion.getValue().getAsignadoPor());
        assertSame(tecnico, asignacion.getValue().getResponsableUsuario());
        var actuacion = ArgumentCaptor.forClass(ActuacionIncidenciaEntity.class);
        verify(actuacionRepositorio).save(actuacion.capture());
        assertSame(portero, actuacion.getValue().getActor());
    }

    @Test void laAsignacionNoSobrescribeUnCasoQueYaFueAsignado() {
        autenticar("PORTERIA_SEGURIDAD");
        when(repositorio.findParaAsignacion(7L)).thenReturn(Optional.of(IncidenciaEntity.builder().id(7L)
                .estado(EstadoIncidenciaEntity.builder().codigo("ASIGNADA").build()).build()));
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> servicio.clasificarDesdeGestion(solicitud(), 7L)).getStatusCode());
        verify(repositorio, never()).save(any());
        verifyNoInteractions(asignacionRepositorio, actuacionRepositorio);
    }

    @Test void porteriaUsaElAccesoDeGestionYNoElDeClasificacionAdministrativa() {
        autenticar("PORTERIA_SEGURIDAD");
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> servicio.clasificar(solicitud(), 7L)).getStatusCode());
        verifyNoInteractions(repositorio);
    }
}
