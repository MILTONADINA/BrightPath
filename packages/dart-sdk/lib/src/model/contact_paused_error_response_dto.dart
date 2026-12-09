//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/contact_paused_error_body_dto.dart';
import 'package:brightpath_api/src/model/contact_paused_error_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'contact_paused_error_response_dto.g.dart';

/// ContactPausedErrorResponseDto
///
/// Properties:
/// * [success]
/// * [data] - Always null on an error response; carries no data
/// * [error]
/// * [meta]
@BuiltValue()
abstract class ContactPausedErrorResponseDto
    implements
        Built<
          ContactPausedErrorResponseDto,
          ContactPausedErrorResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Always null on an error response; carries no data
  @BuiltValueField(wireName: r'data')
  JsonObject? get data;

  @BuiltValueField(wireName: r'error')
  ContactPausedErrorBodyDto get error;

  @BuiltValueField(wireName: r'meta')
  ContactPausedErrorMetaDto get meta;

  ContactPausedErrorResponseDto._();

  factory ContactPausedErrorResponseDto([
    void updates(ContactPausedErrorResponseDtoBuilder b),
  ]) = _$ContactPausedErrorResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ContactPausedErrorResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ContactPausedErrorResponseDto> get serializer =>
      _$ContactPausedErrorResponseDtoSerializer();
}

class _$ContactPausedErrorResponseDtoSerializer
    implements PrimitiveSerializer<ContactPausedErrorResponseDto> {
  @override
  final Iterable<Type> types = const [
    ContactPausedErrorResponseDto,
    _$ContactPausedErrorResponseDto,
  ];

  @override
  final String wireName = r'ContactPausedErrorResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ContactPausedErrorResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield object.data == null
        ? null
        : serializers.serialize(
            object.data,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'error';
    yield serializers.serialize(
      object.error,
      specifiedType: const FullType(ContactPausedErrorBodyDto),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ContactPausedErrorMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ContactPausedErrorResponseDto object, {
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
    required ContactPausedErrorResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.data = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ContactPausedErrorBodyDto),
                  )
                  as ContactPausedErrorBodyDto;
          result.error.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ContactPausedErrorMetaDto),
                  )
                  as ContactPausedErrorMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ContactPausedErrorResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ContactPausedErrorResponseDtoBuilder();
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
