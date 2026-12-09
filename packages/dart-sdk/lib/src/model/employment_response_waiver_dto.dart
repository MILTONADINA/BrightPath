//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_response_waiver_dto.g.dart';

/// EmploymentResponseWaiverDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same waiver
/// * [findingId] - Finding whose response step is waived
/// * [redundancyProposalId] - Redundancy proposal whose response step is waived
/// * [jurisdiction] - Jurisdiction of the decision policy
/// * [reasonRef] - Reference to the recorded waiver reason
@BuiltValue()
abstract class EmploymentResponseWaiverDto
    implements
        Built<EmploymentResponseWaiverDto, EmploymentResponseWaiverDtoBuilder> {
  /// Client-generated intent id; a replay returns the same waiver
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Finding whose response step is waived
  @BuiltValueField(wireName: r'finding_id')
  String? get findingId;

  /// Redundancy proposal whose response step is waived
  @BuiltValueField(wireName: r'redundancy_proposal_id')
  String? get redundancyProposalId;

  /// Jurisdiction of the decision policy
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  /// Reference to the recorded waiver reason
  @BuiltValueField(wireName: r'reason_ref')
  String get reasonRef;

  EmploymentResponseWaiverDto._();

  factory EmploymentResponseWaiverDto([
    void updates(EmploymentResponseWaiverDtoBuilder b),
  ]) = _$EmploymentResponseWaiverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentResponseWaiverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentResponseWaiverDto> get serializer =>
      _$EmploymentResponseWaiverDtoSerializer();
}

class _$EmploymentResponseWaiverDtoSerializer
    implements PrimitiveSerializer<EmploymentResponseWaiverDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentResponseWaiverDto,
    _$EmploymentResponseWaiverDto,
  ];

  @override
  final String wireName = r'EmploymentResponseWaiverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentResponseWaiverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.findingId != null) {
      yield r'finding_id';
      yield serializers.serialize(
        object.findingId,
        specifiedType: const FullType(String),
      );
    }
    if (object.redundancyProposalId != null) {
      yield r'redundancy_proposal_id';
      yield serializers.serialize(
        object.redundancyProposalId,
        specifiedType: const FullType(String),
      );
    }
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'reason_ref';
    yield serializers.serialize(
      object.reasonRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentResponseWaiverDto object, {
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
    required EmploymentResponseWaiverDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'finding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.findingId = valueDes;
          break;
        case r'redundancy_proposal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.redundancyProposalId = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'reason_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentResponseWaiverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentResponseWaiverDtoBuilder();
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
