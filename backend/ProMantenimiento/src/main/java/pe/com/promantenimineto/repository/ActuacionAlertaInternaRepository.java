package pe.com.promantenimineto.repository;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.ActuacionAlertaInternaEntity;

public interface ActuacionAlertaInternaRepository extends JpaRepository<ActuacionAlertaInternaEntity, Long> {
	
	@Query("""
		    SELECT a.observacion FROM ActuacionAlertaInternaEntity a WHERE a.alerta.id = :alertaId AND a.observacion IS NOT NULL ORDER BY a.creadoEn DESC, a.id DESC
		""")
		List<String> findUltimasObservaciones( @Param("alertaId") Long alertaId, Pageable pageable );
	
	@Query("""
		    SELECT a FROM ActuacionAlertaInternaEntity a
		    JOIN FETCH a.actor
		    JOIN FETCH a.estadoNuevo 
		    LEFT JOIN FETCH a.estadoAnterior 
		    WHERE a.alerta.id = :alertaId ORDER BY a.creadoEn ASC, a.id ASC
		""")
		List<ActuacionAlertaInternaEntity> findHistorialByAlertaId( @Param("alertaId") Long alertaId );

}