
package pe.com.promantenimineto.service;

import java.util.List;

import pe.com.promantenimineto.entity.ActuacionAlertaInternaEntity;
import pe.com.promantenimineto.entity.AlertaInternaEntity;

public interface AlertaInternaService {
	
	AlertaInternaEntity findById(Long id);

    AlertaInternaEntity emitir(
            Long tipoAlertaId,
            String ubicacion,
            String descripcion
    );

    List<AlertaInternaEntity> findAllBandeja();

    List<AlertaInternaEntity> findByResidente();
    
    List<ActuacionAlertaInternaEntity> obtenerHistorial(Long id);
    
    AlertaInternaEntity confirmarRecepcion(Long id);
    
    AlertaInternaEntity actualizarEstado(Long id, String observacion);

}
