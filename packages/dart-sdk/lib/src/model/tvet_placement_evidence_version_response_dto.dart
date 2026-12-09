//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_evidence_version_response_dto.g.dart';

/// TvetPlacementEvidenceVersionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [createdAt]
/// * [version]
/// * [recordedBy]
/// * [subjectKind]
/// * [subjectId]
/// * [evidenceClass]
/// * [ownerUserId]
/// * [ownerRole]
/// * [validFrom]
/// * [validUntil]
/// * [digest]
@BuiltValue()
abstract class TvetPlacementEvidenceVersionResponseDto
    implements
        Built<
          TvetPlacementEvidenceVersionResponseDto,
          TvetPlacementEvidenceVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'recorded_by')
  String? get recordedBy;

  @BuiltValueField(wireName: r'subject_kind')
  String get subjectKind;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'evidence_class')
  String get evidenceClass;

  @BuiltValueField(wireName: r'owner_user_id')
  String? get ownerUserId;

  @BuiltValueField(wireName: r'owner_role')
  String? get ownerRole;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_until')
  DateTime get validUntil;

  @BuiltValueField(wireName: r'digest')
  String get digest;

  TvetPlacementEvidenceVersionResponseDto._();

  factory TvetPlacementEvidenceVersionResponseDto([
    void updates(TvetPlacementEvidenceVersionResponseDtoBuilder b),
  ]) = _$TvetPlacementEvidenceVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementEvidenceVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementEvidenceVersionResponseDto> get serializer =>
      _$TvetPlacementEvidenceVersionResponseDtoSerializer();
}

class _$TvetPlacementEvidenceVersionResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementEvidenceVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementEvidenceVersionResponseDto,
    _$TvetPlacementEvidenceVersionResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementEvidenceVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementEvidenceVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'recorded_by';
    yield object.recordedBy == null
        ? null
        : serializers.serialize(
            object.recordedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_class';
    yield serializers.serialize(
      object.evidenceClass,
      specifiedType: const FullType(String),
    );
    yield r'owner_user_id';
    yield object.ownerUserId == null
        ? null
        : serializers.serialize(
            object.ownerUserId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'owner_role';
    yield object.ownerRole == null
        ? null
        : serializers.serialize(
            object.ownerRole,
            specifiedType: const FullType.nullable(String),
          );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_until';
    yield serializers.serialize(
      object.validUntil,
      specifiedType: const FullType(DateTime),
    );
    yield r'digest';
    yield serializers.serialize(
      object.digest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementEvidenceVersionResponseDto object, {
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
    required TvetPlacementEvidenceVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recordedBy = valueDes;
          break;
        case r'subject_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectKind = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'evidence_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceClass = valueDes;
          break;
        case r'owner_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ownerUserId = valueDes;
          break;
        case r'owner_role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ownerRole = valueDes;
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validUntil = valueDes;
          break;
        case r'digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.digest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementEvidenceVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementEvidenceVersionResponseDtoBuilder();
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
