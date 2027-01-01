//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_record_decision_dto.g.dart';

/// GovernedRecordDecisionDto
///
/// Properties:
/// * [intentId]
/// * [draftId]
@BuiltValue()
abstract class GovernedRecordDecisionDto
    implements
        Built<GovernedRecordDecisionDto, GovernedRecordDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'draftId')
  String get draftId;

  GovernedRecordDecisionDto._();

  factory GovernedRecordDecisionDto(
          [void updates(GovernedRecordDecisionDtoBuilder b)]) =
      _$GovernedRecordDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedRecordDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedRecordDecisionDto> get serializer =>
      _$GovernedRecordDecisionDtoSerializer();
}

class _$GovernedRecordDecisionDtoSerializer
    implements PrimitiveSerializer<GovernedRecordDecisionDto> {
  @override
  final Iterable<Type> types = const [
    GovernedRecordDecisionDto,
    _$GovernedRecordDecisionDto
  ];

  @override
  final String wireName = r'GovernedRecordDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedRecordDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'draftId';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedRecordDecisionDto object, {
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
    required GovernedRecordDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'draftId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernedRecordDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedRecordDecisionDtoBuilder();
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
