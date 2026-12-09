package pe.com.promantenimineto.restcontroller;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import pe.com.promantenimineto.entity.UsuarioPerfilEntity;
import pe.com.promantenimineto.entity.VisitaEntity;
import pe.com.promantenimineto.service.VisitaService;

@RestController
@RequestMapping("/api/visita")
public class VisitaRestController {

    @Autowired
    private VisitaService servicio;
    @Autowired
    private DataSource dataSource; //temporal
    

    @GetMapping
    public List<VisitaEntity> findAll() {
        return servicio.findAll();
    }

    @GetMapping("/custom")
    public List<VisitaEntity> findAllCustom() {
        return servicio.findAllCustom();
    }

    @GetMapping("/{id}")
    public VisitaEntity findById(@PathVariable Long id) {
        return servicio.findById(id);
    }

    @PostMapping
    public VisitaEntity add(@RequestBody VisitaEntity obj) {
        UsuarioPerfilEntity usuario = obtenerUsuarioAutenticado();
        return servicio.add(obj, usuario.getId());
    }

    @PutMapping("/{id}")
    public VisitaEntity update(
        @RequestBody VisitaEntity obj,
        @PathVariable Long id
    ) {
        return servicio.update(obj, id);
    }

    @DeleteMapping("/{id}")
    public VisitaEntity delete(@PathVariable Long id) {
        return servicio.delete(id);
    }

    @PatchMapping("/{id}")
    public VisitaEntity enable(@PathVariable Long id) {
        return servicio.enable(id);
    }

    @GetMapping("/mis-visitas")
    public List<VisitaEntity> findMisVisitas() {
        UsuarioPerfilEntity usuario = obtenerUsuarioAutenticado();
        return servicio.findByAutorizadoPorId(usuario.getId());
    }

    @PostMapping("/{id}/generar-codigo")
    public VisitaEntity generarCodigoAcceso(@PathVariable Long id) {
        UsuarioPerfilEntity usuario = obtenerUsuarioAutenticado();
        return servicio.generarCodigoAcceso(id, usuario.getId());
    }
    
    @GetMapping("/esperadas-hoy")
    public List<VisitaEntity> findVisitasEsperadasHoy() {

        obtenerUsuarioAutenticado();

        return servicio.findVisitasEsperadasHoy();
    }

    // =====================================================
    // HU-ACC-03: VALIDAR ACCESO
    // =====================================================

    @PostMapping("/validar-acceso")
    public Map<String, Object> validarAcceso(
        @RequestBody Map<String, String> datos
    ) {

        UsuarioPerfilEntity portero = obtenerUsuarioAutenticado();

        String identificador = datos.get("identificador");
        String tipoIdentificador = datos.get("tipoIdentificador");

        return servicio.validarAcceso(
            identificador,
            tipoIdentificador,
            portero.getId()
        );
    }

    // =====================================================
    // HU-ACC-03: REGISTRAR INGRESO
    // =====================================================

    @PostMapping("/{id}/registrar-ingreso")
    public VisitaEntity registrarIngreso( @PathVariable Long id, @RequestBody(required = false) Map<String, String> datos ) {
        UsuarioPerfilEntity portero = obtenerUsuarioAutenticado();
        String observacion = datos != null
            ? datos.get("observacion")
            : null;

        return servicio.registrarIngreso( id, portero.getId(), observacion );
    }
    
    @PostMapping("/{id}/registrar-salida")
    public VisitaEntity registrarSalida(
        @PathVariable Long id,
        @RequestBody(required = false) Map<String, String> datos
    ) {

        UsuarioPerfilEntity portero = obtenerUsuarioAutenticado();

        String observacion = datos != null
            ? datos.get("observacion")
            : null;

        return servicio.registrarSalida(
            id,
            portero.getId(),
            observacion
        );
    }
    

    // =====================================================
    // OBTENER USUARIO AUTENTICADO
    // =====================================================

    private UsuarioPerfilEntity obtenerUsuarioAutenticado() {

        Authentication authentication =
            SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null ||
            !(authentication.getPrincipal() instanceof UsuarioPerfilEntity usuario)) {

            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "No se pudo identificar al usuario autenticado"
            );
        }

        return usuario;
    }
    
    
    /*
    @GetMapping("/debug-hora")
    public Map<String, Object> debugHora() {

        Map<String, Object> respuesta = new HashMap<>();

        respuesta.put("horaBackend", LocalDateTime.now());
        respuesta.put("zonaBackend",
            java.time.ZoneId.systemDefault().toString());
        respuesta.put("horaUTC", java.time.Instant.now());

        return respuesta;
    }
    
    
    @GetMapping("/debug-mysql")
    public Map<String, Object> debugMysql() throws SQLException {

        Map<String, Object> respuesta = new HashMap<>();

        try (
            Connection conexion = dataSource.getConnection();
            Statement statement = conexion.createStatement();
            ResultSet resultado = statement.executeQuery("""
                SELECT
                    NOW() AS horaActual,
                    UTC_TIMESTAMP() AS horaUTC,
                    @@SESSION.time_zone AS zonaSesion,
                    TIMEDIFF(NOW(), UTC_TIMESTAMP()) AS diferencia
            """)
        ) {
            if (resultado.next()) {
                respuesta.put("horaActual", resultado.getString("horaActual"));
                respuesta.put("horaUTC", resultado.getString("horaUTC"));
                respuesta.put("zonaSesion", resultado.getString("zonaSesion"));
                respuesta.put("diferencia", resultado.getString("diferencia"));
            }
        }

        return respuesta;
    }
    */
    
    
}
