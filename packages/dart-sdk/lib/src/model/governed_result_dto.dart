//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_result_dto.g.dart';

/// GovernedResultDto
///
/// Properties:
/// * [id]
@BuiltValue()
abstract class GovernedResultDto
    implements Built<GovernedResultDto, GovernedResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  GovernedResultDto._();

  factory GovernedResultDto([void updates(GovernedResultDtoBuilder b)]) =
      _$GovernedResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedResultDto> get serializer =>
      _$GovernedResultDtoSerializer();
}

class _$GovernedResultDtoSerializer
    implements PrimitiveSerializer<GovernedResultDto> {
  @override
  final Iterable<Type> types = const [GovernedResultDto, _$GovernedResultDto];

  @override
  final String wireName = r'GovernedResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedResultDto object, {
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
    GovernedResultDto object, {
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
    required GovernedResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  GovernedResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedResultDtoBuilder();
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
