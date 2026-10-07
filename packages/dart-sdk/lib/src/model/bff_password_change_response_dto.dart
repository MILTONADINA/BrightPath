//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bff_web_session_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_password_change_response_dto.g.dart';

/// BffPasswordChangeResponseDto
///
/// Properties:
/// * [passwordChanged]
/// * [session] - The replacement session, or null when the password changed but the portal must sign in again
@BuiltValue()
abstract class BffPasswordChangeResponseDto
    implements
        Built<
          BffPasswordChangeResponseDto,
          BffPasswordChangeResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'passwordChanged')
  bool get passwordChanged;

  /// The replacement session, or null when the password changed but the portal must sign in again
  @BuiltValueField(wireName: r'session')
  BffWebSessionResponseDto? get session;

  BffPasswordChangeResponseDto._();

  factory BffPasswordChangeResponseDto([
    void updates(BffPasswordChangeResponseDtoBuilder b),
  ]) = _$BffPasswordChangeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffPasswordChangeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffPasswordChangeResponseDto> get serializer =>
      _$BffPasswordChangeResponseDtoSerializer();
}

class _$BffPasswordChangeResponseDtoSerializer
    implements PrimitiveSerializer<BffPasswordChangeResponseDto> {
  @override
  final Iterable<Type> types = const [
    BffPasswordChangeResponseDto,
    _$BffPasswordChangeResponseDto,
  ];

  @override
  final String wireName = r'BffPasswordChangeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffPasswordChangeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'passwordChanged';
    yield serializers.serialize(
      object.passwordChanged,
      specifiedType: const FullType(bool),
    );
    yield r'session';
    yield object.session == null
        ? null
        : serializers.serialize(
            object.session,
            specifiedType: const FullType.nullable(BffWebSessionResponseDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffPasswordChangeResponseDto object, {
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
    required BffPasswordChangeResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'passwordChanged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passwordChanged = valueDes;
          break;
        case r'session':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      BffWebSessionResponseDto,
                    ),
                  )
                  as BffWebSessionResponseDto?;
          if (valueDes == null) continue;
          result.session.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffPasswordChangeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffPasswordChangeResponseDtoBuilder();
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
