package pe.com.promantenimineto.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.IncidenciaEntity;

public interface IncidenciaRepository extends JpaRepository<IncidenciaEntity, Long> {

    @Query("select d from IncidenciaEntity d")
    List<IncidenciaEntity> findAllCustom();
    
    @Query(value = """
    	    SELECT COALESCE(
    	        MAX(CAST(SUBSTRING(codigo, 10) AS UNSIGNED)),
    	        0
    	    )
    	    FROM incidencia
    	    WHERE codigo LIKE CONCAT('INC-', :anio, '-%')
    	    """, nativeQuery = true)
    	int obtenerUltimoCorrelativo(@Param("anio") int anio);
    
    @Query("SELECT i FROM IncidenciaEntity i WHERE i.solicitante.id = :usuarioId")
    List<IncidenciaEntity> findBySolicitanteId(
        @Param("usuarioId") Long usuarioId
    );

    @Query("SELECT i FROM IncidenciaEntity i WHERE i.responsableActual.id = :usuarioId")
    List<IncidenciaEntity> findByResponsableActualId(
        @Param("usuarioId") Long usuarioId
    );
    
    
    @Query(value = """
    	    SELECT COUNT(*)
    	    FROM (
    	        SELECT i.activo_id
    	        FROM incidencia i
    	        WHERE i.activo_id IS NOT NULL
    	          AND i.fecha_reporte >= :fechaInicio
    	          AND i.fecha_reporte < :fechaFin
    	        GROUP BY i.activo_id
    	        HAVING COUNT(i.id) >= 2
    	    ) AS fallas_recurrentes
    	    """, nativeQuery = true)
    	Long contarActivosConFallasRecurrentes(
    	    @Param("fechaInicio") LocalDateTime fechaInicio,
    	    @Param("fechaFin") LocalDateTime fechaFin
    	);

}