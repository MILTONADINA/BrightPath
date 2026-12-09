//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_response_waiver_record_dto.g.dart';

/// EmploymentResponseWaiverRecordDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [findingId]
/// * [redundancyProposalId]
/// * [policyVersionId]
/// * [waivedBy]
@BuiltValue()
abstract class EmploymentResponseWaiverRecordDto
    implements
        Built<
          EmploymentResponseWaiverRecordDto,
          EmploymentResponseWaiverRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'finding_id')
  String? get findingId;

  @BuiltValueField(wireName: r'redundancy_proposal_id')
  String? get redundancyProposalId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'waived_by')
  String get waivedBy;

  EmploymentResponseWaiverRecordDto._();

  factory EmploymentResponseWaiverRecordDto([
    void updates(EmploymentResponseWaiverRecordDtoBuilder b),
  ]) = _$EmploymentResponseWaiverRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentResponseWaiverRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentResponseWaiverRecordDto> get serializer =>
      _$EmploymentResponseWaiverRecordDtoSerializer();
}

class _$EmploymentResponseWaiverRecordDtoSerializer
    implements PrimitiveSerializer<EmploymentResponseWaiverRecordDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentResponseWaiverRecordDto,
    _$EmploymentResponseWaiverRecordDto,
  ];

  @override
  final String wireName = r'EmploymentResponseWaiverRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentResponseWaiverRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'finding_id';
    yield object.findingId == null
        ? null
        : serializers.serialize(
            object.findingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'redundancy_proposal_id';
    yield object.redundancyProposalId == null
        ? null
        : serializers.serialize(
            object.redundancyProposalId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'waived_by';
    yield serializers.serialize(
      object.waivedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentResponseWaiverRecordDto object, {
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
    required EmploymentResponseWaiverRecordDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'finding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.findingId = valueDes;
          break;
        case r'redundancy_proposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.redundancyProposalId = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'waived_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.waivedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentResponseWaiverRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentResponseWaiverRecordDtoBuilder();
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
