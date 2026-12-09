//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_leave_dto.g.dart';

/// CorrectLeaveDto
///
/// Properties:
/// * [reason] - Reason for the appeal
/// * [baseVersion] - Decision version the appellant read; must be current
/// * [intentId] - Client-generated idempotency key for this appeal
@BuiltValue()
abstract class CorrectLeaveDto
    implements Built<CorrectLeaveDto, CorrectLeaveDtoBuilder> {
  /// Reason for the appeal
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Decision version the appellant read; must be current
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Client-generated idempotency key for this appeal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CorrectLeaveDto._();

  factory CorrectLeaveDto([void updates(CorrectLeaveDtoBuilder b)]) =
      _$CorrectLeaveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectLeaveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectLeaveDto> get serializer =>
      _$CorrectLeaveDtoSerializer();
}

class _$CorrectLeaveDtoSerializer
    implements PrimitiveSerializer<CorrectLeaveDto> {
  @override
  final Iterable<Type> types = const [CorrectLeaveDto, _$CorrectLeaveDto];

  @override
  final String wireName = r'CorrectLeaveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectLeaveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectLeaveDto object, {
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
    required CorrectLeaveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectLeaveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectLeaveDtoBuilder();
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
