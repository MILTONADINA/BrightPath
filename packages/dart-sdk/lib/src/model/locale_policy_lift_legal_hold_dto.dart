//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_lift_legal_hold_dto.g.dart';

/// LocalePolicyLiftLegalHoldDto
///
/// Properties:
/// * [intentId]
/// * [reason]
/// * [evidenceRef] - Reference of the evidence relied on to lift the hold
@BuiltValue()
abstract class LocalePolicyLiftLegalHoldDto
    implements
        Built<LocalePolicyLiftLegalHoldDto,
            LocalePolicyLiftLegalHoldDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reference of the evidence relied on to lift the hold
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  LocalePolicyLiftLegalHoldDto._();

  factory LocalePolicyLiftLegalHoldDto(
          [void updates(LocalePolicyLiftLegalHoldDtoBuilder b)]) =
      _$LocalePolicyLiftLegalHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLiftLegalHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLiftLegalHoldDto> get serializer =>
      _$LocalePolicyLiftLegalHoldDtoSerializer();
}

class _$LocalePolicyLiftLegalHoldDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLiftLegalHoldDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLiftLegalHoldDto,
    _$LocalePolicyLiftLegalHoldDto
  ];

  @override
  final String wireName = r'LocalePolicyLiftLegalHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLiftLegalHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyLiftLegalHoldDto object, {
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
    required LocalePolicyLiftLegalHoldDtoBuilder result,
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
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyLiftLegalHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLiftLegalHoldDtoBuilder();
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
