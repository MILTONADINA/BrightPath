//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'declare_diet_limit_dto.g.dart';

/// DeclareDietLimitDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this declaration
/// * [learnerId] - Learner the limit is declared for
/// * [dietLimit] - The diet limit, one line
@BuiltValue()
abstract class DeclareDietLimitDto
    implements Built<DeclareDietLimitDto, DeclareDietLimitDtoBuilder> {
  /// Client-generated idempotency key for this declaration
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Learner the limit is declared for
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// The diet limit, one line
  @BuiltValueField(wireName: r'diet_limit')
  String get dietLimit;

  DeclareDietLimitDto._();

  factory DeclareDietLimitDto([void updates(DeclareDietLimitDtoBuilder b)]) =
      _$DeclareDietLimitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DeclareDietLimitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DeclareDietLimitDto> get serializer =>
      _$DeclareDietLimitDtoSerializer();
}

class _$DeclareDietLimitDtoSerializer
    implements PrimitiveSerializer<DeclareDietLimitDto> {
  @override
  final Iterable<Type> types = const [
    DeclareDietLimitDto,
    _$DeclareDietLimitDto
  ];

  @override
  final String wireName = r'DeclareDietLimitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DeclareDietLimitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'diet_limit';
    yield serializers.serialize(
      object.dietLimit,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DeclareDietLimitDto object, {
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
    required DeclareDietLimitDtoBuilder result,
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
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'diet_limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dietLimit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DeclareDietLimitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DeclareDietLimitDtoBuilder();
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
