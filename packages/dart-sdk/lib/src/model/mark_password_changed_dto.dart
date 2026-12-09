//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mark_password_changed_dto.g.dart';

/// MarkPasswordChangedDto
///
/// Properties:
/// * [newPassword] - New password to apply after password-policy validation
@BuiltValue()
abstract class MarkPasswordChangedDto
    implements Built<MarkPasswordChangedDto, MarkPasswordChangedDtoBuilder> {
  /// New password to apply after password-policy validation
  @BuiltValueField(wireName: r'newPassword')
  String get newPassword;

  MarkPasswordChangedDto._();

  factory MarkPasswordChangedDto([
    void updates(MarkPasswordChangedDtoBuilder b),
  ]) = _$MarkPasswordChangedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MarkPasswordChangedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MarkPasswordChangedDto> get serializer =>
      _$MarkPasswordChangedDtoSerializer();
}

class _$MarkPasswordChangedDtoSerializer
    implements PrimitiveSerializer<MarkPasswordChangedDto> {
  @override
  final Iterable<Type> types = const [
    MarkPasswordChangedDto,
    _$MarkPasswordChangedDto,
  ];

  @override
  final String wireName = r'MarkPasswordChangedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MarkPasswordChangedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'newPassword';
    yield serializers.serialize(
      object.newPassword,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MarkPasswordChangedDto object, {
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
    required MarkPasswordChangedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'newPassword':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.newPassword = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MarkPasswordChangedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MarkPasswordChangedDtoBuilder();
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
