//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'policy_session_dto.g.dart';

/// PolicySessionDto
///
/// Properties:
/// * [id]
@BuiltValue()
abstract class PolicySessionDto
    implements Built<PolicySessionDto, PolicySessionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  PolicySessionDto._();

  factory PolicySessionDto([void updates(PolicySessionDtoBuilder b)]) =
      _$PolicySessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PolicySessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PolicySessionDto> get serializer =>
      _$PolicySessionDtoSerializer();
}

class _$PolicySessionDtoSerializer
    implements PrimitiveSerializer<PolicySessionDto> {
  @override
  final Iterable<Type> types = const [PolicySessionDto, _$PolicySessionDto];

  @override
  final String wireName = r'PolicySessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PolicySessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PolicySessionDto object, {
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
    required PolicySessionDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PolicySessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PolicySessionDtoBuilder();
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
