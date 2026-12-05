
package pe.com.promantenimineto.restcontroller;

import java.time.LocalDate;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import pe.com.promantenimineto.entity.UsuarioPerfilEntity;
import pe.com.promantenimineto.service.IndicadorMantenimientoService;

@RestController
@RequestMapping("/api/indicadores-mantenimiento")
public class IndicadorMantenimientoRestController {

    @Autowired
    private IndicadorMantenimientoService servicio;

    @GetMapping
    public Map<String, Object> obtenerIndicadores(

            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate fechaInicio,

            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate fechaFin) {

        Authentication autenticacion = SecurityContextHolder.getContext().getAuthentication();

        if (autenticacion == null || !(autenticacion.getPrincipal() instanceof UsuarioPerfilEntity)) {
            throw new ResponseStatusException( HttpStatus.UNAUTHORIZED, "No se pudo identificar al usuario autenticado." );
        }
        UsuarioPerfilEntity usuario = (UsuarioPerfilEntity) autenticacion.getPrincipal();

        if (usuario.getRol() == null || !"ADMINISTRADOR".equals( usuario.getRol().getCodigo())) {
            throw new ResponseStatusException( HttpStatus.FORBIDDEN, "Solo el administrador puede consultar estos indicadores." );
        }
        try {
            return servicio.obtenerIndicadores(fechaInicio, fechaFin);

        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException( HttpStatus.BAD_REQUEST, e.getMessage() );
        }
    }
}
