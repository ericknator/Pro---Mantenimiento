package pe.com.promantenimineto.restcontroller;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.ResponseStatus;

import pe.com.promantenimineto.entity.ActuacionAlertaInternaEntity;
import pe.com.promantenimineto.entity.AlertaInternaEntity;
import pe.com.promantenimineto.service.AlertaInternaService;

@RestController
@CrossOrigin
@RequestMapping("/api/alerta-interna")
public class AlertaInternaRestController {

    @Autowired
    private AlertaInternaService servicio;
    
    @GetMapping("/{id}")
    public AlertaInternaEntity findById(@PathVariable Long id) {
        return servicio.findById(id);
    }

    // Emitir alerta interna.
    @PostMapping
    public AlertaInternaEntity emitir( @RequestBody Map<String, Object> body) {
        Long tipoAlertaId = body.get("tipoAlertaId") == null ? null : Long.valueOf(body.get("tipoAlertaId").toString());
        String ubicacion = body.get("ubicacion") == null ? null : body.get("ubicacion").toString();
        String descripcion = body.get("descripcion") == null ? null : body.get("descripcion").toString();
        
        return servicio.emitir( tipoAlertaId, ubicacion, descripcion );
    }

    // Consultar bandeja de administración y portería.
    @GetMapping("/bandeja")
    public List<AlertaInternaEntity> findAllBandeja() {
        return servicio.findAllBandeja();
    }

    // Consultar historial del residente autenticado.
    @GetMapping("/mis-alertas")
    public List<AlertaInternaEntity> findByResidente() {
        return servicio.findByResidente();
    }
    
    // HU-ALT-03: Confirmar recepción de alerta.
    @PatchMapping("/{id}/confirmar-recepcion")
    public AlertaInternaEntity confirmarRecepcion(@PathVariable Long id) {
        return servicio.confirmarRecepcion(id);
    }
    
    @PatchMapping("/{id}/actualizar-estado")
    public ResponseEntity<AlertaInternaEntity> actualizarEstado( @PathVariable Long id, @RequestBody Map<String, String> body) {
        String observacion = body.get("observacion");
        return ResponseEntity.ok( servicio.actualizarEstado(id, observacion) );
    }
    
    public record RegistrarAccion(
            @NotBlank @Size(max = 80) String tipo,
            @NotBlank @Size(max = 2000) String descripcion,
            @NotNull LocalDateTime fechaAccion) {}

    public record ReferenciaAlerta(Long id) {}

    public record AccionRegistrada(Long id, ReferenciaAlerta alerta) {}

    @PostMapping("/{id}/acciones")
    @ResponseStatus(HttpStatus.CREATED)
    public AccionRegistrada registrarAccion(@PathVariable Long id, @Valid @RequestBody RegistrarAccion datos) {
        Long accionId = servicio.registrarAccion(id, datos.tipo(), datos.descripcion(), datos.fechaAccion());
        return new AccionRegistrada(accionId, new ReferenciaAlerta(id));
    }

    @GetMapping("/{id}/historial")
    public List<ActuacionAlertaInternaEntity> obtenerHistorial(@PathVariable Long id) {
        return servicio.obtenerHistorial(id);
    }
}
