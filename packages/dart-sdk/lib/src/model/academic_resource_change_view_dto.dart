//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_window_dto.dart';
import 'package:brightpath_api/src/model/record_boundary_resource_safety_view_dto.dart';
import 'package:brightpath_api/src/model/academic_resource_revalidation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_resource_change_view_dto.g.dart';

/// AcademicResourceChangeViewDto
///
/// Properties:
/// * [id]
/// * [resourceKey]
/// * [versionNo]
/// * [name]
/// * [resourceKind]
/// * [capacity]
/// * [effectiveFrom]
/// * [availability]
/// * [accessibility]
/// * [safetyAssertions]
/// * [evidenceProvenance]
/// * [status]
/// * [publishedAt]
/// * [reservesCapacity] - Defining a resource never reserves capacity or grants access
/// * [facilityId]
/// * [revalidation]
@BuiltValue()
abstract class AcademicResourceChangeViewDto
    implements
        Built<AcademicResourceChangeViewDto,
            AcademicResourceChangeViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'resource_key')
  String get resourceKey;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'resource_kind')
  String get resourceKind;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'availability')
  BuiltList<RecordBoundaryResourceWindowDto> get availability;

  @BuiltValueField(wireName: r'accessibility')
  BuiltList<String> get accessibility;

  @BuiltValueField(wireName: r'safety_assertions')
  BuiltList<RecordBoundaryResourceSafetyViewDto> get safetyAssertions;

  @BuiltValueField(wireName: r'evidence_provenance')
  String get evidenceProvenance;

  @BuiltValueField(wireName: r'status')
  AcademicResourceChangeViewDtoStatusEnum get status;
  // enum statusEnum {  published,  superseded,  };

  @BuiltValueField(wireName: r'published_at')
  String get publishedAt;

  /// Defining a resource never reserves capacity or grants access
  @BuiltValueField(wireName: r'reserves_capacity')
  bool get reservesCapacity;

  @BuiltValueField(wireName: r'facility_id')
  String? get facilityId;

  @BuiltValueField(wireName: r'revalidation')
  AcademicResourceRevalidationDto get revalidation;

  AcademicResourceChangeViewDto._();

  factory AcademicResourceChangeViewDto(
          [void updates(AcademicResourceChangeViewDtoBuilder b)]) =
      _$AcademicResourceChangeViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicResourceChangeViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicResourceChangeViewDto> get serializer =>
      _$AcademicResourceChangeViewDtoSerializer();
}

class _$AcademicResourceChangeViewDtoSerializer
    implements PrimitiveSerializer<AcademicResourceChangeViewDto> {
  @override
  final Iterable<Type> types = const [
    AcademicResourceChangeViewDto,
    _$AcademicResourceChangeViewDto
  ];

  @override
  final String wireName = r'AcademicResourceChangeViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicResourceChangeViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'resource_key';
    yield serializers.serialize(
      object.resourceKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'resource_kind';
    yield serializers.serialize(
      object.resourceKind,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'availability';
    yield serializers.serialize(
      object.availability,
      specifiedType: const FullType(
          BuiltList, [FullType(RecordBoundaryResourceWindowDto)]),
    );
    yield r'accessibility';
    yield serializers.serialize(
      object.accessibility,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'safety_assertions';
    yield serializers.serialize(
      object.safetyAssertions,
      specifiedType: const FullType(
          BuiltList, [FullType(RecordBoundaryResourceSafetyViewDto)]),
    );
    yield r'evidence_provenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(AcademicResourceChangeViewDtoStatusEnum),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(String),
    );
    yield r'reserves_capacity';
    yield serializers.serialize(
      object.reservesCapacity,
      specifiedType: const FullType(bool),
    );
    yield r'facility_id';
    yield object.facilityId == null
        ? null
        : serializers.serialize(
            object.facilityId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'revalidation';
    yield serializers.serialize(
      object.revalidation,
      specifiedType: const FullType(AcademicResourceRevalidationDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicResourceChangeViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AcademicResourceChangeViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'resource_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.resourceKey = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'resource_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.resourceKind = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'availability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryResourceWindowDto)]),
          ) as BuiltList<RecordBoundaryResourceWindowDto>;
          result.availability.replace(valueDes);
          break;
        case r'accessibility':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.accessibility.replace(valueDes);
          break;
        case r'safety_assertions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecordBoundaryResourceSafetyViewDto)]),
          ) as BuiltList<RecordBoundaryResourceSafetyViewDto>;
          result.safetyAssertions.replace(valueDes);
          break;
        case r'evidence_provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceProvenance = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AcademicResourceChangeViewDtoStatusEnum),
          ) as AcademicResourceChangeViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publishedAt = valueDes;
          break;
        case r'reserves_capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.reservesCapacity = valueDes;
          break;
        case r'facility_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.facilityId = valueDes;
          break;
        case r'revalidation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AcademicResourceRevalidationDto),
          ) as AcademicResourceRevalidationDto;
          result.revalidation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicResourceChangeViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicResourceChangeViewDtoBuilder();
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

class AcademicResourceChangeViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const AcademicResourceChangeViewDtoStatusEnum published =
      _$academicResourceChangeViewDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const AcademicResourceChangeViewDtoStatusEnum superseded =
      _$academicResourceChangeViewDtoStatusEnum_superseded;

  static Serializer<AcademicResourceChangeViewDtoStatusEnum> get serializer =>
      _$academicResourceChangeViewDtoStatusEnumSerializer;

  const AcademicResourceChangeViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<AcademicResourceChangeViewDtoStatusEnum> get values =>
      _$academicResourceChangeViewDtoStatusEnumValues;
  static AcademicResourceChangeViewDtoStatusEnum valueOf(String name) =>
      _$academicResourceChangeViewDtoStatusEnumValueOf(name);
}
