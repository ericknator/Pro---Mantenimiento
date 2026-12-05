package pe.com.promantenimineto.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.TareaPreventivaEntity;

public interface TareaPreventivaRepository extends JpaRepository<TareaPreventivaEntity, Long> {
    
    //obtiene todas las tareas.
	@Query("SELECT t FROM TareaPreventivaEntity t")
    List<TareaPreventivaEntity> findAllCustom();

    //obtiene tareas asignadas a un responsable, ordenadas por fecha programada.
	@Query("""
        SELECT t FROM TareaPreventivaEntity t WHERE t.responsable.id = :responsableId
        ORDER BY t.programadaPara ASC
        """)
    List<TareaPreventivaEntity> findByResponsableId(
            @Param("responsableId") Long responsableId
    );
	
	
	@Query("""
	    SELECT COUNT(t)
	    FROM TareaPreventivaEntity t
	    WHERE t.estado.codigo = 'PROGRAMADA'
	      AND t.programadaPara >= :hoy
	      AND t.programadaPara >= :fechaInicio
	      AND t.programadaPara < :fechaFin
	    """)
	Long contarPendientes(
	    @Param("fechaInicio") LocalDateTime fechaInicio,
	    @Param("fechaFin") LocalDateTime fechaFin,
	    @Param("hoy") LocalDateTime hoy
	);

	@Query("""
	    SELECT COUNT(t)
	    FROM TareaPreventivaEntity t
	    WHERE (
	        t.estado.codigo = 'VENCIDA'
	        OR (
	            t.estado.codigo = 'PROGRAMADA'
	            AND t.programadaPara < :hoy
	        )
	    )
	    AND t.programadaPara >= :fechaInicio
	    AND t.programadaPara < :fechaFin
	    """)
	Long contarVencidas(
	    @Param("fechaInicio") LocalDateTime fechaInicio,
	    @Param("fechaFin") LocalDateTime fechaFin,
	    @Param("hoy") LocalDateTime hoy
	);
	
	
	@Query("""
	    SELECT COUNT(t)
	    FROM TareaPreventivaEntity t
	    WHERE t.estado.codigo = 'EJECUTADA'
	    AND t.fechaFin >= :fechaInicio
	    AND t.fechaFin < :fechaFin
	    """)
	Long contarEjecutadas(
	    @Param("fechaInicio") LocalDateTime fechaInicio,
	    @Param("fechaFin") LocalDateTime fechaFin
	);

}