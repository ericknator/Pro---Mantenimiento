
package pe.com.promantenimineto.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.AlertaInternaEntity;

public interface AlertaInternaRepository
        extends JpaRepository<AlertaInternaEntity, Long> {

    @Query("SELECT a FROM AlertaInternaEntity a ORDER BY a.fechaEmision DESC")
    List<AlertaInternaEntity> findAllCustom();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM AlertaInternaEntity a WHERE a.id = :id")
    Optional<AlertaInternaEntity> buscarParaGestion(@Param("id") Long id);

    List<AlertaInternaEntity> findByResidenteIdOrderByFechaEmisionDesc(Long residenteId);
}
