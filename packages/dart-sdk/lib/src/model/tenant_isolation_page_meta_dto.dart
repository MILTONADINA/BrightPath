//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tenant_isolation_page_cohort_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenant_isolation_page_meta_dto.g.dart';

/// TenantIsolationPageMetaDto
///
/// Properties:
/// * [consistency]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
/// * [cohort]
/// * [completeCohort] - True only for a SNAPSHOT page bound to an exact cohort
/// * [integrity]
@BuiltValue()
abstract class TenantIsolationPageMetaDto
    implements
        Built<TenantIsolationPageMetaDto, TenantIsolationPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'consistency')
  TenantIsolationPageMetaDtoConsistencyEnum get consistency;
  // enum consistencyEnum {  LIVE_KEYSET,  SNAPSHOT,  STATIC_BOUNDED,  };

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'cohort')
  TenantIsolationPageCohortDto? get cohort;

  /// True only for a SNAPSHOT page bound to an exact cohort
  @BuiltValueField(wireName: r'complete_cohort')
  bool get completeCohort;

  @BuiltValueField(wireName: r'integrity')
  TenantIsolationPageMetaDtoIntegrityEnum get integrity;
  // enum integrityEnum {  VERIFIED,  UNVERIFIED,  };

  TenantIsolationPageMetaDto._();

  factory TenantIsolationPageMetaDto([
    void updates(TenantIsolationPageMetaDtoBuilder b),
  ]) = _$TenantIsolationPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenantIsolationPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenantIsolationPageMetaDto> get serializer =>
      _$TenantIsolationPageMetaDtoSerializer();
}

class _$TenantIsolationPageMetaDtoSerializer
    implements PrimitiveSerializer<TenantIsolationPageMetaDto> {
  @override
  final Iterable<Type> types = const [
    TenantIsolationPageMetaDto,
    _$TenantIsolationPageMetaDto,
  ];

  @override
  final String wireName = r'TenantIsolationPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenantIsolationPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'consistency';
    yield serializers.serialize(
      object.consistency,
      specifiedType: const FullType(TenantIsolationPageMetaDtoConsistencyEnum),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    if (object.nextCursor != null) {
      yield r'nextCursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.cohort != null) {
      yield r'cohort';
      yield serializers.serialize(
        object.cohort,
        specifiedType: const FullType(TenantIsolationPageCohortDto),
      );
    }
    yield r'complete_cohort';
    yield serializers.serialize(
      object.completeCohort,
      specifiedType: const FullType(bool),
    );
    yield r'integrity';
    yield serializers.serialize(
      object.integrity,
      specifiedType: const FullType(TenantIsolationPageMetaDtoIntegrityEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenantIsolationPageMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TenantIsolationPageMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'consistency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenantIsolationPageMetaDtoConsistencyEnum,
                    ),
                  )
                  as TenantIsolationPageMetaDtoConsistencyEnum;
          result.consistency = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'cohort':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TenantIsolationPageCohortDto),
                  )
                  as TenantIsolationPageCohortDto;
          result.cohort.replace(valueDes);
          break;
        case r'complete_cohort':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.completeCohort = valueDes;
          break;
        case r'integrity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenantIsolationPageMetaDtoIntegrityEnum,
                    ),
                  )
                  as TenantIsolationPageMetaDtoIntegrityEnum;
          result.integrity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenantIsolationPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenantIsolationPageMetaDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class TenantIsolationPageMetaDtoConsistencyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TenantIsolationPageMetaDtoConsistencyEnum LIVE_KEYSET =
      _$tenantIsolationPageMetaDtoConsistencyEnum_LIVE_KEYSET;
  @BuiltValueEnumConst(wireName: r'SNAPSHOT')
  static const TenantIsolationPageMetaDtoConsistencyEnum SNAPSHOT =
      _$tenantIsolationPageMetaDtoConsistencyEnum_SNAPSHOT;
  @BuiltValueEnumConst(wireName: r'STATIC_BOUNDED')
  static const TenantIsolationPageMetaDtoConsistencyEnum STATIC_BOUNDED =
      _$tenantIsolationPageMetaDtoConsistencyEnum_STATIC_BOUNDED;

  static Serializer<TenantIsolationPageMetaDtoConsistencyEnum> get serializer =>
      _$tenantIsolationPageMetaDtoConsistencyEnumSerializer;

  const TenantIsolationPageMetaDtoConsistencyEnum._(String name) : super(name);

  static BuiltSet<TenantIsolationPageMetaDtoConsistencyEnum> get values =>
      _$tenantIsolationPageMetaDtoConsistencyEnumValues;
  static TenantIsolationPageMetaDtoConsistencyEnum valueOf(String name) =>
      _$tenantIsolationPageMetaDtoConsistencyEnumValueOf(name);
}

class TenantIsolationPageMetaDtoIntegrityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VERIFIED')
  static const TenantIsolationPageMetaDtoIntegrityEnum VERIFIED =
      _$tenantIsolationPageMetaDtoIntegrityEnum_VERIFIED;
  @BuiltValueEnumConst(wireName: r'UNVERIFIED')
  static const TenantIsolationPageMetaDtoIntegrityEnum UNVERIFIED =
      _$tenantIsolationPageMetaDtoIntegrityEnum_UNVERIFIED;

  static Serializer<TenantIsolationPageMetaDtoIntegrityEnum> get serializer =>
      _$tenantIsolationPageMetaDtoIntegrityEnumSerializer;

  const TenantIsolationPageMetaDtoIntegrityEnum._(String name) : super(name);

  static BuiltSet<TenantIsolationPageMetaDtoIntegrityEnum> get values =>
      _$tenantIsolationPageMetaDtoIntegrityEnumValues;
  static TenantIsolationPageMetaDtoIntegrityEnum valueOf(String name) =>
      _$tenantIsolationPageMetaDtoIntegrityEnumValueOf(name);
}
