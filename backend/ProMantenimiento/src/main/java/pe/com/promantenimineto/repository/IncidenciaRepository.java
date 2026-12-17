package pe.com.promantenimineto.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.IncidenciaEntity;

public interface IncidenciaRepository extends JpaRepository<IncidenciaEntity, Long> {

    @Query("select d from IncidenciaEntity d")
    List<IncidenciaEntity> findAllCustom();

    @EntityGraph(attributePaths = {"categoria", "prioridad", "estado", "solicitante", "responsableActual", "activo"})
    List<IncidenciaEntity> findAllByOrderByFechaReporteDesc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM IncidenciaEntity i WHERE i.id = :id")
    Optional<IncidenciaEntity> findParaAsignacion(@Param("id") Long id);
    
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
    
    
 // Incidencias abiertas: estados que no son finales
    @Query("""
        SELECT COUNT(i)
        FROM IncidenciaEntity i
        WHERE i.estado.esEstadoFinal = false
        """)
    Long contarIncidenciasAbiertas();


    // Incidencias críticas
    @Query("""
        SELECT COUNT(i)
        FROM IncidenciaEntity i
        WHERE i.prioridad.codigo = 'CRITICA'
        """)
    Long contarIncidenciasCriticas();


    // Incidencias en atención
    @Query("""
        SELECT COUNT(i)
        FROM IncidenciaEntity i
        WHERE i.estado.codigo = 'EN_ATENCION'
        """)
    Long contarIncidenciasEnAtencion();


    // Total de incidencias reportadas durante el periodo
    @Query("""
        SELECT COUNT(i)
        FROM IncidenciaEntity i
        WHERE i.fechaReporte >= :fechaInicio
          AND i.fechaReporte < :fechaFin
        """)
    Long contarIncidenciasPeriodo(
        @Param("fechaInicio") LocalDateTime fechaInicio,
        @Param("fechaFin") LocalDateTime fechaFin
    );


    // Cantidad de incidencias agrupadas por categoría durante el periodo
    @Query("""
        SELECT i.categoria.nombre, COUNT(i)
        FROM IncidenciaEntity i
        WHERE i.fechaReporte >= :fechaInicio
          AND i.fechaReporte < :fechaFin
        GROUP BY i.categoria.nombre
        ORDER BY COUNT(i) DESC
        """)
    List<Object[]> obtenerIncidenciasPorCategoria(
        @Param("fechaInicio") LocalDateTime fechaInicio,
        @Param("fechaFin") LocalDateTime fechaFin
    );

}
