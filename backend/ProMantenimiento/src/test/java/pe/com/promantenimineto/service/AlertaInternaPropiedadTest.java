package pe.com.promantenimineto.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import java.time.LocalDateTime;
import java.util.List;
import java.util.ArrayList;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import pe.com.promantenimineto.entity.ActuacionAlertaInternaEntity;
import pe.com.promantenimineto.entity.AlertaInternaEntity;
import pe.com.promantenimineto.entity.EstadoAlertaInternaEntity;
import pe.com.promantenimineto.entity.RolEntity;
import pe.com.promantenimineto.entity.UsuarioPerfilEntity;
import pe.com.promantenimineto.repository.AlertaInternaRepository;
import pe.com.promantenimineto.repository.ActuacionAlertaInternaRepository;
import pe.com.promantenimineto.restcontroller.AlertaInternaRestController;
import pe.com.promantenimineto.service.impl.AlertaInternaServiceImpl;

// Dos perfiles sintéticos autenticados en memoria; HTTP simulado, sin Firebase/MySQL reales.
@ExtendWith(MockitoExtension.class)
class AlertaInternaPropiedadTest {
    @Mock private AlertaInternaRepository repositorio;
    @Mock private ActuacionAlertaInternaRepository actuaciones;
    @InjectMocks private AlertaInternaServiceImpl service;
    private MockMvc mvc;
    private UsuarioPerfilEntity propietario;
    private AlertaInternaEntity alerta;

    @BeforeEach void preparar() {
        propietario = residente(11L);
        alerta = AlertaInternaEntity.builder().id(77L).residente(propietario).ubicacion("Torre QA").build();
        var controller = new AlertaInternaRestController();
        ReflectionTestUtils.setField(controller, "servicio", service);
        mvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @AfterEach void limpiar() { SecurityContextHolder.clearContext(); }

    @Test void propietarioConsultaSuAlertaPorIdentificador() throws Exception {
        autenticar(propietario);
        when(repositorio.findById(77L)).thenReturn(Optional.of(alerta));
        when(actuaciones.findUltimasObservaciones(eq(77L), any())).thenReturn(List.of());
        mvc.perform(get("/api/alerta-interna/77")).andExpect(status().isOk());
    }

    @Test void otroResidenteRecibe403SinDatosDeLaAlertaAjena() throws Exception {
        autenticar(residente(22L));
        when(repositorio.findById(77L)).thenReturn(Optional.of(alerta));
        mvc.perform(get("/api/alerta-interna/77"))
            .andExpect(status().isForbidden()).andExpect(content().string(""));
    }

    @Test void listadoDelSegundoResidenteNoIncluyeAlertasDelPrimero() throws Exception {
        autenticar(residente(22L));
        when(repositorio.findByResidenteIdOrderByFechaEmisionDesc(22L)).thenReturn(List.of());
        mvc.perform(get("/api/alerta-interna/mis-alertas"))
            .andExpect(status().isOk()).andExpect(content().json("[]"));
    }

    @Test void porteriaGuardaAccionYRecuperaElMismoIdSinCambiarEstado() throws Exception {
        var portero = perfil(33L, "PORTERIA_SEGURIDAD");
        var estado = EstadoAlertaInternaEntity.builder().id(3L).codigo("EN_ATENCION").build();
        alerta.setEstado(estado);
        autenticar(portero);
        var historial = new ArrayList<ActuacionAlertaInternaEntity>();
        when(repositorio.buscarParaGestion(77L)).thenReturn(Optional.of(alerta));
        when(actuaciones.save(any(ActuacionAlertaInternaEntity.class))).thenAnswer(invocacion -> {
            ActuacionAlertaInternaEntity accion = invocacion.getArgument(0);
            accion.setId(51L);
            historial.add(accion);
            return accion;
        });

        mvc.perform(post("/api/alerta-interna/77/acciones").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"tipo":"Verificación","descripcion":"  Se coordinó la revisión.  ","fechaAccion":"2026-12-17T09:30:00"}
                        """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").value(51))
            .andExpect(jsonPath("$.alerta.id").value(77));

        var accion = historial.getFirst();
        assertSame(portero, accion.getActor());
        assertSame(estado, alerta.getEstado());
        assertSame(estado, accion.getEstadoAnterior());
        assertSame(estado, accion.getEstadoNuevo());
        assertEquals(LocalDateTime.of(2026, 12, 17, 9, 30), accion.getCreadoEn());
        assertEquals("Verificación: Se coordinó la revisión.", accion.getObservacion());

        autenticar(perfil(41L, "ADMINISTRADOR"));
        when(repositorio.findById(77L)).thenReturn(Optional.of(alerta));
        when(actuaciones.findUltimasObservaciones(eq(77L), any())).thenReturn(List.of());
        when(actuaciones.findHistorialByAlertaId(77L)).thenReturn(historial);
        mvc.perform(get("/api/alerta-interna/77/historial"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value(51))
            .andExpect(jsonPath("$[0].actor.id").value(33))
            .andExpect(jsonPath("$[0].estadoNuevo.codigo").value("EN_ATENCION"));
    }

    @Test void rechazaAccionSinDescripcionONoAutorizada() throws Exception {
        autenticar(perfil(33L, "PORTERIA_SEGURIDAD"));
        mvc.perform(post("/api/alerta-interna/77/acciones").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"tipo":"Verificación","descripcion":"    ","fechaAccion":"2026-12-17T09:30:00"}
                        """))
            .andExpect(status().isBadRequest());

        for (String rol : List.of("RESIDENTE", "ADMINISTRADOR")) {
            autenticar(perfil(11L, rol));
            mvc.perform(post("/api/alerta-interna/77/acciones").contentType(MediaType.APPLICATION_JSON)
                    .content("""
                            {"tipo":"Verificación","descripcion":"Acción válida","fechaAccion":"2026-12-17T09:30:00"}
                            """))
                .andExpect(status().isForbidden());
        }
        verifyNoInteractions(repositorio, actuaciones);
    }

    @Test void unaAlertaAtendidaRechazaElRegistroDeAcciones() throws Exception {
        autenticar(perfil(33L, "PORTERIA_SEGURIDAD"));
        alerta.setEstado(EstadoAlertaInternaEntity.builder().codigo("ATENDIDA").build());
        when(repositorio.buscarParaGestion(77L)).thenReturn(Optional.of(alerta));

        mvc.perform(post("/api/alerta-interna/77/acciones").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"tipo":"Verificación","descripcion":"Acción válida","fechaAccion":"2026-12-17T09:30:00"}
                        """))
            .andExpect(status().isConflict());
        verifyNoInteractions(actuaciones);
    }

    private UsuarioPerfilEntity residente(Long id) {
        return perfil(id, "RESIDENTE");
    }

    private UsuarioPerfilEntity perfil(Long id, String rol) {
        return UsuarioPerfilEntity.builder().id(id).nombres("Usuario QA").activo(true)
            .rol(RolEntity.builder().codigo(rol).activo(true).build()).build();
    }
    private void autenticar(UsuarioPerfilEntity perfil) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
            perfil, null, List.of(new SimpleGrantedAuthority("ROLE_" + perfil.getRol().getCodigo()))));
    }
}
