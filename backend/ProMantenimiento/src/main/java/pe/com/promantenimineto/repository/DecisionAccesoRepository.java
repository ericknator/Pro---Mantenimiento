
package pe.com.promantenimineto.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.DecisionAccesoEntity;

public interface DecisionAccesoRepository extends JpaRepository<DecisionAccesoEntity, Long> {

    @Query("""
        SELECT d
        FROM DecisionAccesoEntity d
        WHERE d.portero.id = :porteroId
        AND d.fechaDecision BETWEEN :fechaInicio AND :fechaFin
        ORDER BY d.fechaDecision DESC
        """)
    List<DecisionAccesoEntity> findByPorteroYFecha(
        @Param("porteroId") Long porteroId,
        @Param("fechaInicio") LocalDateTime fechaInicio,
        @Param("fechaFin") LocalDateTime fechaFin
    );

    @Query("""
        SELECT d
        FROM DecisionAccesoEntity d
        WHERE d.visita.id = :visitaId
        ORDER BY d.fechaDecision DESC
        """)
    List<DecisionAccesoEntity> findByVisitaId(
        @Param("visitaId") Long visitaId
    );
}
