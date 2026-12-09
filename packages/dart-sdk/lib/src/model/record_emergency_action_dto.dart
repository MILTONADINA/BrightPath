//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_emergency_action_dto.g.dart';

/// RecordEmergencyActionDto
///
/// Properties:
/// * [learnerId] - Learner UUID
/// * [intentId] - Client intent id for replay
/// * [reason] - Why the action was taken
/// * [disclosureScope] - Minimum disclosure scope (vocabulary set by the school)
@BuiltValue()
abstract class RecordEmergencyActionDto
    implements
        Built<RecordEmergencyActionDto, RecordEmergencyActionDtoBuilder> {
  /// Learner UUID
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Client intent id for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Why the action was taken
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Minimum disclosure scope (vocabulary set by the school)
  @BuiltValueField(wireName: r'disclosure_scope')
  String get disclosureScope;

  RecordEmergencyActionDto._();

  factory RecordEmergencyActionDto([
    void updates(RecordEmergencyActionDtoBuilder b),
  ]) = _$RecordEmergencyActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordEmergencyActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordEmergencyActionDto> get serializer =>
      _$RecordEmergencyActionDtoSerializer();
}

class _$RecordEmergencyActionDtoSerializer
    implements PrimitiveSerializer<RecordEmergencyActionDto> {
  @override
  final Iterable<Type> types = const [
    RecordEmergencyActionDto,
    _$RecordEmergencyActionDto,
  ];

  @override
  final String wireName = r'RecordEmergencyActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordEmergencyActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'disclosure_scope';
    yield serializers.serialize(
      object.disclosureScope,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordEmergencyActionDto object, {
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
    required RecordEmergencyActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'disclosure_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclosureScope = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordEmergencyActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordEmergencyActionDtoBuilder();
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
