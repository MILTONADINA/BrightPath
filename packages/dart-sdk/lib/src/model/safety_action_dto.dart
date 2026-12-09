//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'safety_action_dto.g.dart';

/// SafetyActionDto
///
/// Properties:
/// * [actionCode] - Closed action code
/// * [recipientPrincipalId] - Recipient principal
/// * [intentId] - Request intent
@BuiltValue()
abstract class SafetyActionDto
    implements Built<SafetyActionDto, SafetyActionDtoBuilder> {
  /// Closed action code
  @BuiltValueField(wireName: r'action_code')
  String get actionCode;

  /// Recipient principal
  @BuiltValueField(wireName: r'recipient_principal_id')
  String get recipientPrincipalId;

  /// Request intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SafetyActionDto._();

  factory SafetyActionDto([void updates(SafetyActionDtoBuilder b)]) =
      _$SafetyActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SafetyActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SafetyActionDto> get serializer =>
      _$SafetyActionDtoSerializer();
}

class _$SafetyActionDtoSerializer
    implements PrimitiveSerializer<SafetyActionDto> {
  @override
  final Iterable<Type> types = const [SafetyActionDto, _$SafetyActionDto];

  @override
  final String wireName = r'SafetyActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SafetyActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action_code';
    yield serializers.serialize(
      object.actionCode,
      specifiedType: const FullType(String),
    );
    yield r'recipient_principal_id';
    yield serializers.serialize(
      object.recipientPrincipalId,
      specifiedType: const FullType(String),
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
    SafetyActionDto object, {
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
    required SafetyActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actionCode = valueDes;
          break;
        case r'recipient_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientPrincipalId = valueDes;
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
  SafetyActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SafetyActionDtoBuilder();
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
