//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_contact_change_prove_old_dto.g.dart';

/// IdentityContactChangeProveOldDto
///
/// Properties:
/// * [code] - Six-digit single-use code
@BuiltValue()
abstract class IdentityContactChangeProveOldDto
    implements
        Built<
          IdentityContactChangeProveOldDto,
          IdentityContactChangeProveOldDtoBuilder
        > {
  /// Six-digit single-use code
  @BuiltValueField(wireName: r'code')
  String get code;

  IdentityContactChangeProveOldDto._();

  factory IdentityContactChangeProveOldDto([
    void updates(IdentityContactChangeProveOldDtoBuilder b),
  ]) = _$IdentityContactChangeProveOldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContactChangeProveOldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContactChangeProveOldDto> get serializer =>
      _$IdentityContactChangeProveOldDtoSerializer();
}

class _$IdentityContactChangeProveOldDtoSerializer
    implements PrimitiveSerializer<IdentityContactChangeProveOldDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContactChangeProveOldDto,
    _$IdentityContactChangeProveOldDto,
  ];

  @override
  final String wireName = r'IdentityContactChangeProveOldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContactChangeProveOldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityContactChangeProveOldDto object, {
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
    required IdentityContactChangeProveOldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContactChangeProveOldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContactChangeProveOldDtoBuilder();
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
