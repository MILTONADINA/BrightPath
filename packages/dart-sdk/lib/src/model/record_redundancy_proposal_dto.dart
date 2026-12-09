//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_redundancy_proposal_dto.g.dart';

/// RecordRedundancyProposalDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same proposal
/// * [jurisdiction] - Jurisdiction of the selection policy, e.g. ZA or NG-LA
/// * [consultationRef] - Reference to the lawful consultation record
/// * [evidenceVersionRef] - Reference to the evidence version relied on
/// * [employeeResponseRef] - Reference to the employee's response
/// * [reasonsRef] - Reference to the written reasons
/// * [appealWindowRef] - Reference to the appeal window
@BuiltValue()
abstract class RecordRedundancyProposalDto
    implements
        Built<RecordRedundancyProposalDto, RecordRedundancyProposalDtoBuilder> {
  /// Client-generated intent id; a replay returns the same proposal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Jurisdiction of the selection policy, e.g. ZA or NG-LA
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  /// Reference to the lawful consultation record
  @BuiltValueField(wireName: r'consultation_ref')
  String get consultationRef;

  /// Reference to the evidence version relied on
  @BuiltValueField(wireName: r'evidence_version_ref')
  String get evidenceVersionRef;

  /// Reference to the employee's response
  @BuiltValueField(wireName: r'employee_response_ref')
  String get employeeResponseRef;

  /// Reference to the written reasons
  @BuiltValueField(wireName: r'reasons_ref')
  String get reasonsRef;

  /// Reference to the appeal window
  @BuiltValueField(wireName: r'appeal_window_ref')
  String get appealWindowRef;

  RecordRedundancyProposalDto._();

  factory RecordRedundancyProposalDto([
    void updates(RecordRedundancyProposalDtoBuilder b),
  ]) = _$RecordRedundancyProposalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRedundancyProposalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRedundancyProposalDto> get serializer =>
      _$RecordRedundancyProposalDtoSerializer();
}

class _$RecordRedundancyProposalDtoSerializer
    implements PrimitiveSerializer<RecordRedundancyProposalDto> {
  @override
  final Iterable<Type> types = const [
    RecordRedundancyProposalDto,
    _$RecordRedundancyProposalDto,
  ];

  @override
  final String wireName = r'RecordRedundancyProposalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRedundancyProposalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'consultation_ref';
    yield serializers.serialize(
      object.consultationRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_version_ref';
    yield serializers.serialize(
      object.evidenceVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'employee_response_ref';
    yield serializers.serialize(
      object.employeeResponseRef,
      specifiedType: const FullType(String),
    );
    yield r'reasons_ref';
    yield serializers.serialize(
      object.reasonsRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_window_ref';
    yield serializers.serialize(
      object.appealWindowRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordRedundancyProposalDto object, {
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
    required RecordRedundancyProposalDtoBuilder result,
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
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'consultation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consultationRef = valueDes;
          break;
        case r'evidence_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceVersionRef = valueDes;
          break;
        case r'employee_response_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeResponseRef = valueDes;
          break;
        case r'reasons_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonsRef = valueDes;
          break;
        case r'appeal_window_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealWindowRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordRedundancyProposalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRedundancyProposalDtoBuilder();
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
