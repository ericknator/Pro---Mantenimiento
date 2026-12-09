package pe.com.promantenimineto.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.AccesoVisitaEntity;

public interface AccesoVisitaRepository extends JpaRepository<AccesoVisitaEntity, Long> {

    @Query("select d from AccesoVisitaEntity d")
    List<AccesoVisitaEntity> findAllCustom();
    
    @Query("""
            SELECT a
            FROM AccesoVisitaEntity a
            WHERE a.visita.id = :visitaId
            AND a.fechaSalida IS NULL
            """)
        Optional<AccesoVisitaEntity> findIngresoActivo(
            @Param("visitaId") Long visitaId
        );

}