//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_relationship_row_dto.g.dart';

/// StaffWorkLeaveRelationshipRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [staffId]
/// * [contractEvidenceKind]
/// * [contractEvidenceRef]
/// * [startsOn] - Calendar date column, serialized as midnight UTC
/// * [endsOn] - Calendar date column, serialized as midnight UTC
/// * [intentId]
/// * [requestDigest]
/// * [recordedBy]
/// * [createdAt]
@BuiltValue()
abstract class StaffWorkLeaveRelationshipRowDto
    implements
        Built<
          StaffWorkLeaveRelationshipRowDto,
          StaffWorkLeaveRelationshipRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'contract_evidence_kind')
  String get contractEvidenceKind;

  @BuiltValueField(wireName: r'contract_evidence_ref')
  String get contractEvidenceRef;

  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'starts_on')
  DateTime get startsOn;

  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'ends_on')
  DateTime? get endsOn;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  StaffWorkLeaveRelationshipRowDto._();

  factory StaffWorkLeaveRelationshipRowDto([
    void updates(StaffWorkLeaveRelationshipRowDtoBuilder b),
  ]) = _$StaffWorkLeaveRelationshipRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveRelationshipRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveRelationshipRowDto> get serializer =>
      _$StaffWorkLeaveRelationshipRowDtoSerializer();
}

class _$StaffWorkLeaveRelationshipRowDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveRelationshipRowDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveRelationshipRowDto,
    _$StaffWorkLeaveRelationshipRowDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveRelationshipRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveRelationshipRowDto object, {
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
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'contract_evidence_kind';
    yield serializers.serialize(
      object.contractEvidenceKind,
      specifiedType: const FullType(String),
    );
    yield r'contract_evidence_ref';
    yield serializers.serialize(
      object.contractEvidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'starts_on';
    yield serializers.serialize(
      object.startsOn,
      specifiedType: const FullType(DateTime),
    );
    yield r'ends_on';
    yield object.endsOn == null
        ? null
        : serializers.serialize(
            object.endsOn,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveRelationshipRowDto object, {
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
    required StaffWorkLeaveRelationshipRowDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'contract_evidence_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contractEvidenceKind = valueDes;
          break;
        case r'contract_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contractEvidenceRef = valueDes;
          break;
        case r'starts_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.startsOn = valueDes;
          break;
        case r'ends_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.endsOn = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveRelationshipRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveRelationshipRowDtoBuilder();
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
