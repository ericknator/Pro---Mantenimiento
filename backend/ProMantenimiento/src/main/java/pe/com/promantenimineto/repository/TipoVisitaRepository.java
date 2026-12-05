package pe.com.promantenimineto.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import pe.com.promantenimineto.entity.TipoVisitaEntity;

public interface TipoVisitaRepository extends JpaRepository<TipoVisitaEntity, Long> {

    @Query("select d from TipoVisitaEntity d where d.activo=true")
    List<TipoVisitaEntity> findAllCustom();

    @Query("""
    	    SELECT t FROM TipoVisitaEntity t WHERE t.id = :id AND t.activo = true
    	""")
    	Optional<TipoVisitaEntity> findActivoById(@Param("id") Long id);
}