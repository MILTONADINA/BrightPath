//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_password_change_dto.g.dart';

/// BffPasswordChangeDto
///
/// Properties:
/// * [currentPassword]
/// * [newPassword]
@BuiltValue()
abstract class BffPasswordChangeDto
    implements Built<BffPasswordChangeDto, BffPasswordChangeDtoBuilder> {
  @BuiltValueField(wireName: r'currentPassword')
  String get currentPassword;

  @BuiltValueField(wireName: r'newPassword')
  String get newPassword;

  BffPasswordChangeDto._();

  factory BffPasswordChangeDto([void updates(BffPasswordChangeDtoBuilder b)]) =
      _$BffPasswordChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffPasswordChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffPasswordChangeDto> get serializer =>
      _$BffPasswordChangeDtoSerializer();
}

class _$BffPasswordChangeDtoSerializer
    implements PrimitiveSerializer<BffPasswordChangeDto> {
  @override
  final Iterable<Type> types = const [
    BffPasswordChangeDto,
    _$BffPasswordChangeDto,
  ];

  @override
  final String wireName = r'BffPasswordChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffPasswordChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currentPassword';
    yield serializers.serialize(
      object.currentPassword,
      specifiedType: const FullType(String),
    );
    yield r'newPassword';
    yield serializers.serialize(
      object.newPassword,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffPasswordChangeDto object, {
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
    required BffPasswordChangeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currentPassword':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentPassword = valueDes;
          break;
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
  BffPasswordChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffPasswordChangeDtoBuilder();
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
