//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'duty_pair_dto.g.dart';

/// DutyPairDto
///
/// Properties:
/// * [operationA]
/// * [operationB]
@BuiltValue()
abstract class DutyPairDto implements Built<DutyPairDto, DutyPairDtoBuilder> {
  @BuiltValueField(wireName: r'operation_a')
  String get operationA;

  @BuiltValueField(wireName: r'operation_b')
  String get operationB;

  DutyPairDto._();

  factory DutyPairDto([void updates(DutyPairDtoBuilder b)]) = _$DutyPairDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DutyPairDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DutyPairDto> get serializer => _$DutyPairDtoSerializer();
}

class _$DutyPairDtoSerializer implements PrimitiveSerializer<DutyPairDto> {
  @override
  final Iterable<Type> types = const [DutyPairDto, _$DutyPairDto];

  @override
  final String wireName = r'DutyPairDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DutyPairDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_a';
    yield serializers.serialize(
      object.operationA,
      specifiedType: const FullType(String),
    );
    yield r'operation_b';
    yield serializers.serialize(
      object.operationB,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DutyPairDto object, {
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
    required DutyPairDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_a':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.operationA = valueDes;
          break;
        case r'operation_b':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.operationB = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DutyPairDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DutyPairDtoBuilder();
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
