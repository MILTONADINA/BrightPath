//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'remove_mfa_factor_dto.g.dart';

/// RemoveMfaFactorDto
///
/// Properties:
/// * [factorId]
@BuiltValue()
abstract class RemoveMfaFactorDto
    implements Built<RemoveMfaFactorDto, RemoveMfaFactorDtoBuilder> {
  @BuiltValueField(wireName: r'factorId')
  String get factorId;

  RemoveMfaFactorDto._();

  factory RemoveMfaFactorDto([void updates(RemoveMfaFactorDtoBuilder b)]) =
      _$RemoveMfaFactorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RemoveMfaFactorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RemoveMfaFactorDto> get serializer =>
      _$RemoveMfaFactorDtoSerializer();
}

class _$RemoveMfaFactorDtoSerializer
    implements PrimitiveSerializer<RemoveMfaFactorDto> {
  @override
  final Iterable<Type> types = const [RemoveMfaFactorDto, _$RemoveMfaFactorDto];

  @override
  final String wireName = r'RemoveMfaFactorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RemoveMfaFactorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factorId';
    yield serializers.serialize(
      object.factorId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RemoveMfaFactorDto object, {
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
    required RemoveMfaFactorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factorId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.factorId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RemoveMfaFactorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RemoveMfaFactorDtoBuilder();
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
