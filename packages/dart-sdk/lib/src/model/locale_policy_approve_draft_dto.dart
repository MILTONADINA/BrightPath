//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_approve_draft_dto.g.dart';

/// LocalePolicyApproveDraftDto
///
/// Properties:
/// * [intentId]
/// * [decisionRef] - Reference of the decision that admits this record
@BuiltValue()
abstract class LocalePolicyApproveDraftDto
    implements
        Built<LocalePolicyApproveDraftDto, LocalePolicyApproveDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Reference of the decision that admits this record
  @BuiltValueField(wireName: r'decision_ref')
  String get decisionRef;

  LocalePolicyApproveDraftDto._();

  factory LocalePolicyApproveDraftDto(
          [void updates(LocalePolicyApproveDraftDtoBuilder b)]) =
      _$LocalePolicyApproveDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyApproveDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyApproveDraftDto> get serializer =>
      _$LocalePolicyApproveDraftDtoSerializer();
}

class _$LocalePolicyApproveDraftDtoSerializer
    implements PrimitiveSerializer<LocalePolicyApproveDraftDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyApproveDraftDto,
    _$LocalePolicyApproveDraftDto
  ];

  @override
  final String wireName = r'LocalePolicyApproveDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyApproveDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_ref';
    yield serializers.serialize(
      object.decisionRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyApproveDraftDto object, {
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
    required LocalePolicyApproveDraftDtoBuilder result,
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
        case r'decision_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.decisionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyApproveDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyApproveDraftDtoBuilder();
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
