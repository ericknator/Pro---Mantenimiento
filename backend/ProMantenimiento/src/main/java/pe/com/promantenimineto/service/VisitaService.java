package pe.com.promantenimineto.service;

import java.util.List;
import java.util.Map;

import pe.com.promantenimineto.entity.VisitaEntity;

public interface VisitaService {
	
	List<VisitaEntity> findAll();
	
	List<VisitaEntity> findAllCustom();
	
	List<VisitaEntity> findByAutorizadoPorId(Long usuarioId);
	
	VisitaEntity findById(Long id);
	
	VisitaEntity add(VisitaEntity obj, Long usuarioId);
	
	VisitaEntity update(VisitaEntity obj, Long id);
	
	VisitaEntity delete(Long id);
	
	VisitaEntity enable(Long id);
	
	VisitaEntity generarCodigoAcceso(Long visitaId, Long usuarioId);
	
	// HU-ACC-03: validar QR, código, DNI o visita seleccionada
    Map<String, Object> validarAcceso( String identificador, String tipoIdentificador, Long porteroId );

    // HU-ACC-03: registrar el ingreso confirmado por el portero
    VisitaEntity registrarIngreso( Long visitaId, Long porteroId, String observacion );
    
    // HU-ACC-03: Listar visitas esperadas para hoy
    List<VisitaEntity> findVisitasEsperadasHoy();
    
    VisitaEntity registrarSalida( Long visitaId, Long porteroId, String observacion );

}
